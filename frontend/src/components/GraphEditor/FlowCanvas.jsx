import React, { useMemo, useState, useCallback, useRef, useEffect } from 'react';
import {
  ReactFlow,
  ReactFlowProvider,
  Controls,
  Background,
  MiniMap,
  useReactFlow,
} from '@xyflow/react';
import ProcessYard from './ProcessYard';
import PlantMachine from './PlantMachine';
import InputMachine from './InputMachine';
import registry from 'nexusflow-nodes';
import CircuitTest from './CircuitTest';
import { ConveyorEdge } from './FactoryEquipment';
import NodeSidebar from './NodeSidebar';
import NodeConfigPanel from './NodeConfigPanel';
import WorkflowToolbar from './WorkflowToolbar';
import JsonExportModal from './JsonExportModal';
import { useWorkflowState } from '../../hooks/useWorkflowState';
import { createWorkflow, updateWorkflow, getWorkflows } from '../../services/api';
import { socket } from '../../services/socket';
import { getWorkflowTemplateById } from '../../utils/workflowTemplates';

function FlowCanvasInner({ account, monitor, onTestFeed, onNotify, onActiveWorkflowsUpdated, onRegisterSaveHandler }) {
  const reactFlowWrapper = useRef(null);
  const { screenToFlowPosition, fitView } = useReactFlow();

  const {
    workflowId,
    setWorkflowId,
    name,
    setName,
    description,
    setDescription,
    isActive,
    nodes,
    edges,
    selectedNodeId,
    setSelectedNodeId,
    selectedEdgeId,
    setSelectedEdgeId,
    selectedNode,
    validation,
    isDirty,
    markSaved,
    onNodesChange,
    onEdgesChange,
    onConnect,
    addNode,
    duplicateNode,
    updateNodeData,
    deleteNode,
    deleteEdge,
    deleteSelected,
    resetWorkflow,
    loadWorkflow,
  } = useWorkflowState(account);

  const [isExportOpen, setIsExportOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [savedWorkflows, setSavedWorkflows] = useState([]);
  const [nodeStates, setNodeStates] = useState({});
  const [edgePulses, setEdgePulses] = useState({});
  const [deployment, setDeployment] = useState(0);
  const [layoutVersion, setLayoutVersion] = useState(0);

  useEffect(() => {
    setNodeStates({});
    setEdgePulses({});
    onActiveWorkflowsUpdated?.(workflowId);
    if (!workflowId) return;
    const onState = message => {
      if (message.workflowId === workflowId) {
        setNodeStates(states => ({ ...states, [message.nodeId]: message }));
      }
    };
    const onPulse = message => {
      if (message.workflowId === workflowId) {
        setEdgePulses(pulses => ({ ...pulses, [message.edgeId]: { receivedAt: Date.now() } }));
      }
    };
    socket.on('node-state', onState);
    socket.on('edge-pulse', onPulse);
    return () => {
      socket.off('node-state', onState);
      socket.off('edge-pulse', onPulse);
    };
  }, [workflowId, deployment, onActiveWorkflowsUpdated]);

  useEffect(() => {
    if (!layoutVersion) return;
    const timer = setTimeout(() => fitView(), 100);
    return () => clearTimeout(timer);
  }, [layoutVersion, fitView]);

  // Fetch saved workflows from MongoDB
  const fetchSavedWorkflows = useCallback(() => {
    getWorkflows()
      .then((res) => {
        if (res.data && Array.isArray(res.data.data)) {
          setSavedWorkflows(res.data.data);
          // If no workflow is bound yet, auto-load active workflow from DB
          if (!workflowId && res.data.data.length > 0) {
            const hasLocalDraft =
              typeof window !== 'undefined' &&
              localStorage.getItem('nexusflow:draft:'+account);
            if (!hasLocalDraft) {
              const activeWf = res.data.data.find((w) => w.isActive) || res.data.data[0];
              if (activeWf) {
                loadWorkflow(activeWf);
              }
            }
          }
        }
      })
      .catch(() => {});
  }, [workflowId, loadWorkflow, account]);

  useEffect(() => {
    fetchSavedWorkflows();
  }, [fetchSavedWorkflows]);

  // Recalibrate React Flow bounds on mount
  useEffect(() => {
    const timer = setTimeout(() => {
      window.dispatchEvent(new Event('resize'));
    }, 150);
    return () => clearTimeout(timer);
  }, []);

  // Keyboard shortcut listener (Delete/Backspace, Escape, Ctrl+D duplicate)
  useEffect(() => {
    const handleKeyDown = (e) => {
      const activeEl = document.activeElement;
      const isInput =
        activeEl &&
        (activeEl.tagName === 'INPUT' ||
          activeEl.tagName === 'TEXTAREA' ||
          activeEl.tagName === 'SELECT');
      if (isInput) return;

      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedNodeId || selectedEdgeId) {
          e.preventDefault();
          deleteSelected();
        }
      } else if (e.key === 'Escape') {
        setSelectedNodeId(null);
        setSelectedEdgeId(null);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') {
        if (selectedNodeId) {
          e.preventDefault();
          const cloned = duplicateNode(selectedNodeId);
          if (cloned && onNotify) {
            onNotify('success', `Duplicated node "${cloned.data?.label || cloned.id}"`);
          }
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedNodeId, selectedEdgeId, deleteSelected, duplicateNode, onNotify]);

  // Register custom node types with React Flow
  const nodeTypes = useMemo(() => {
    const components = { PlantMachine, InputMachine };
    return Object.fromEntries([...registry.definitions, { type: 'transform', component: 'PlantMachine' }]
      .map(node => [node.type, components[node.component]]));
  }, []);

  const edgeTypes = useMemo(() => ({ conveyor: ConveyorEdge }), []);

  // Drag and drop handlers
  const onDragOver = useCallback((event) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
  }, []);

  const onDrop = useCallback(
    (event) => {
      event.preventDefault();
      const type = event.dataTransfer.getData('application/reactflow');
      if (!type) return;

      const position = screenToFlowPosition({
        x: event.clientX,
        y: event.clientY,
      });

      addNode(type, position);
    },
    [screenToFlowPosition, addNode]
  );

  // Selection handlers
  const onNodeClick = useCallback(
    (event, node) => {
      setSelectedNodeId(node.id);
      setSelectedEdgeId(null);
    },
    [setSelectedNodeId, setSelectedEdgeId]
  );

  const onEdgeClick = useCallback(
    (event, edge) => {
      setSelectedEdgeId(edge.id);
      setSelectedNodeId(null);
    },
    [setSelectedEdgeId, setSelectedNodeId]
  );

  const onPaneClick = useCallback(() => {
    setSelectedNodeId(null);
    setSelectedEdgeId(null);
  }, [setSelectedNodeId, setSelectedEdgeId]);

  // Save workflow to backend (Create new or Update existing)
  const handleSave = useCallback(
    async (silent = false) => {
      setIsSaving(true);
      try {
        const cleanNodes = nodes.map((node) => ({
          id: node.id,
          type: node.type,
          position: {
            x: Math.round(node.position?.x ?? 0),
            y: Math.round(node.position?.y ?? 0),
          },
          data: node.data || {},
        }));

        const cleanEdges = edges.map((edge, index) => ({
          id: edge.id || `e-${edge.source}-${edge.target}-${index}`,
          source: edge.source,
          target: edge.target,
          sourceHandle: edge.sourceHandle || undefined,
          targetHandle: edge.targetHandle || undefined,
          animated: Boolean(edge.animated),
          data: edge.data || {},
        }));

        const payload = {
          name,
          description,
          isActive,
          nodes: cleanNodes,
          edges: cleanEdges,
        };

        let res;
        const isValidObjectId = workflowId && /^[0-9a-fA-F]{24}$/.test(workflowId);
        if (isValidObjectId) {
          res = await updateWorkflow(workflowId, payload);
        } else {
          res = await createWorkflow(payload);
        }

        const savedId = res.data?.data?._id || workflowId;
        markSaved(savedId);
        setDeployment(version => version + 1);
        fetchSavedWorkflows();

        if (onNotify && !silent) {
          onNotify('success', `Circuit deployed & saved to MongoDB! (ID: ${savedId})`);
        }
        return true;
      } catch (err) {
        console.error('Failed to save workflow:', err);
        const msg = err.response?.data?.message || err.response?.data?.error || err.message;
        if (onNotify && !silent) {
          onNotify('error', `Save failed: ${msg}`);
        }
        return false;
      } finally {
        setIsSaving(false);
      }
    },
    [
      nodes,
      edges,
      name,
      description,
      isActive,
      workflowId,
      markSaved,
      fetchSavedWorkflows,
      onNotify,
    ]
  );

  // Register save handler to parent
  useEffect(() => {
    if (onRegisterSaveHandler) {
      onRegisterSaveHandler({
        handleSave,
        isDirty,
      });
    }
  }, [onRegisterSaveHandler, handleSave, isDirty]);

  const handleSelectSavedWorkflow = (selectedId) => {
    const targetWf = savedWorkflows.find((w) => w._id === selectedId);
    if (targetWf) {
      loadWorkflow(targetWf);
      setLayoutVersion(version => version + 1);
      if (onNotify) {
        onNotify('success', `Loaded circuit: "${targetWf.name}"`);
      }
    }
  };

  const handleSelectTemplate = (templateId) => {
    const template = getWorkflowTemplateById(templateId);
    if (template) {
      loadWorkflow(template);
      setLayoutVersion(version => version + 1);
      if (onNotify) {
        onNotify('success', `Loaded template: "${template.name}"`);
      }
    }
  };

  const [trace, setTrace] = useState(null);
  const visibleNodes = useMemo(() => nodes.map(node => {
    const liveState = nodeStates[node.id];
    const liveReading = liveState?.value;
    const testReading = trace ? trace[node.id] || 'Waiting for signal'
      : liveReading === undefined ? undefined : `Live · ${liveReading}`;
    return {
      ...node,
      data: {
        ...node.data,
        graphId: workflowId,
        ...(liveState && { liveState }),
        ...(trace && { plant: trace.plant }),
        ...(testReading !== undefined && { testReading }),
      },
    };
  }), [nodes, trace, nodeStates, workflowId]);

  // Keep existing saved layouts inside the yard, including older vertical circuits.
  const yard = useMemo(() => {
    const xs = nodes.map(n => n.position.x), ys = nodes.map(n => n.position.y);
    return [[Math.min(-210,...xs.map(x=>x-90)),Math.min(-220,...ys.map(y=>y-90))],
      [Math.max(1390,...xs.map(x=>x+400)),Math.max(620,...ys.map(y=>y+300))]];
  }, [workflowId, layoutVersion]); // fixed while the user moves equipment
  const hasSelection = Boolean(selectedNodeId || selectedEdgeId);

  return (
    <div className="flex-1 min-h-0 flex flex-col relative bg-slate-950 select-none">
      {/* Top Toolbar */}
      {monitor ? <div className="bay-heading"><div><small>OPERATIONS / TEST CELL</small><h1>Commissioning bay</h1></div><span>{name}</span></div> : <WorkflowToolbar
        name={name}
        onNameChange={setName}
        nodeCount={nodes.length}
        edgeCount={edges.length}
        validation={validation}
        hasSelection={hasSelection}
        onDeleteSelected={deleteSelected}
        onReset={resetWorkflow}
        onExportJson={() => setIsExportOpen(true)}
        onSave={() => handleSave(false)}
        isSaving={isSaving}
        savedWorkflows={savedWorkflows}
        currentWorkflowId={workflowId}
        onSelectWorkflow={handleSelectSavedWorkflow}
        onSelectTemplate={handleSelectTemplate}
        isDirty={isDirty}
      />}

      {/* Main Workspace Area (Sidebar + Canvas + Config Panel) */}
      <div className={`studio-floor flex-1 min-h-0 relative overflow-hidden ${monitor ? "bay-scene" : ""}`}>
        <CircuitTest onTestFeed={onTestFeed} onAlert={message=>onNotify("alert",message)} monitor={monitor} nodes={nodes} edges={edges} validation={validation} onTrace={setTrace} />
        {!monitor && <NodeSidebar onAddNode={(type) => {
          const bounds = reactFlowWrapper.current.getBoundingClientRect();
          addNode(type, screenToFlowPosition({ x: bounds.left + bounds.width / 2, y: bounds.top + bounds.height / 2 }, { snapToGrid: true }));
        }} />}

        {/* Center React Flow Canvas */}
        <div ref={reactFlowWrapper} className="flex-1 min-h-0 relative h-full">
          <ProcessYard bounds={yard}/>
          <ReactFlow
            translateExtent={yard}
            nodeExtent={yard}
            nodesDraggable={!monitor}
            nodesConnectable={!monitor}
            elementsSelectable={!monitor}
            nodesFocusable={!monitor}
            edgesFocusable={!monitor}
            edgesReconnectable={!monitor}
            deleteKeyCode={monitor ? null : ["Backspace", "Delete"]}
            snapToGrid
            snapGrid={[20, 20]}
            nodes={visibleNodes}
            edgeTypes={edgeTypes}
            edges={edges.map(edge => ({ ...edge, type: "conveyor", animated: false,
              data: { ...edge.data, moving: Boolean(trace?.[edge.target]), pulse: edgePulses[edge.id] } }))}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={monitor ? undefined : onConnect}
            onDrop={monitor ? undefined : onDrop}
            onDragOver={monitor ? undefined : onDragOver}
            onNodeClick={monitor ? undefined : onNodeClick}
            onEdgeClick={monitor ? undefined : onEdgeClick}
            onPaneClick={onPaneClick}
            nodeTypes={nodeTypes}
            fitView
            proOptions={{ hideAttribution: true }}
            className="bg-slate-950 h-full w-full"
            defaultEdgeOptions={{
              type: 'smoothstep',
              animated: true,
              style: { stroke: '#38bdf8', strokeWidth: 2 },
            }}
          >
            
            <Controls showInteractive={!monitor}
              className="!bg-slate-900 !border-slate-800 !shadow-xl !rounded-lg [&>button]:!bg-slate-900 [&>button]:!border-slate-800 [&>button]:!text-slate-300 [&>button:hover]:!bg-slate-800 [&>button:hover]:!text-white"
            />
            {!monitor && <MiniMap
              nodeColor={(node) => {
                switch (node.type) {
                  case 'sensor':
                    return '#06b6d4';
                  case 'movingAverage':
                  case 'transform':
                    return '#818cf8';
                  case 'threshold':
                    return '#f59e0b';
                  case 'alert':
                    return '#f43f5e';
                  default:
                    return '#64748b';
                }
              }}
              className="!bg-slate-900/90 !border-slate-800 !rounded-xl !shadow-2xl overflow-hidden"
              maskColor="rgba(2, 6, 23, 0.75)"
            />}
          </ReactFlow>
        </div>

        {/* Right Properties Configuration Panel */}
        {!monitor && selectedNode && (
          <NodeConfigPanel
            node={selectedNode}
            workflowId={workflowId}
            isDirty={isDirty}
            onUpdate={updateNodeData}
            onDelete={deleteNode}
            onClose={() => setSelectedNodeId(null)}
          />
        )}
      </div>

      {/* JSON Schema Export Modal */}
      <JsonExportModal
        isOpen={isExportOpen}
        onClose={() => setIsExportOpen(false)}
        workflow={{ workflowId: workflowId || undefined, name, description, isActive, nodes, edges }}
      />
    </div>
  );
}

export default function FlowCanvas({ account, monitor, onTestFeed, onNotify, onActiveWorkflowsUpdated, onRegisterSaveHandler }) {
  return (
    <ReactFlowProvider>
      <FlowCanvasInner onTestFeed={onTestFeed} account={account} monitor={monitor}
        onNotify={onNotify}
        onActiveWorkflowsUpdated={onActiveWorkflowsUpdated}
        onRegisterSaveHandler={onRegisterSaveHandler}
      />
    </ReactFlowProvider>
  );
}
