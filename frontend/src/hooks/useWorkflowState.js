import { useState, useCallback, useMemo, useEffect, useRef } from 'react';
import { applyNodeChanges, applyEdgeChanges, addEdge } from '@xyflow/react';
import registry from 'nexusflow-nodes';
import { isValidConnection, validateWorkflow } from '../utils/workflowValidator';



const INITIAL_NODES = [
  {
    id: 'sensor_1',
    type: 'sensor',
    position: { x: 0, y: 180 },
    data: {
      label: 'Main Turbine Sensor',
      deviceId: 'TURBINE_01',
      field: 'temperature',
    },
  },
  {
    id: 'moving_avg_1',
    type: 'movingAverage',
    position: { x: 320, y: 40 },
    data: {
      label: 'Window Smoother',
      windowSize: 5,
      operation: 'SMA',
    },
  },
  {
    id: 'threshold_1',
    type: 'threshold',
    position: { x: 640, y: 200 },
    data: {
      label: 'Overheat Guard',
      field: 'temperature',
      operator: '>',
      value: 80,
    },
  },
  {
    id: 'alert_1',
    type: 'alert',
    position: { x: 940, y: 60 },
    data: {
      label: 'Dispatch High Temp Alert',
      message: 'Turbine temperature exceeded critical limit (80°C)',
      severity: 'High',
    },
  },
];

const INITIAL_EDGES = [
  {
    id: 'e_sensor_to_avg',
    source: 'sensor_1',
    target: 'moving_avg_1',
    type: 'smoothstep',
    animated: true,
    style: { stroke: '#38bdf8', strokeWidth: 2 },
  },
  {
    id: 'e_avg_to_thresh',
    source: 'moving_avg_1',
    target: 'threshold_1',
    type: 'smoothstep',
    animated: true,
    style: { stroke: '#818cf8', strokeWidth: 2 },
  },
  {
    id: 'e_thresh_to_alert',
    source: 'threshold_1',
    target: 'alert_1',
    type: 'smoothstep',
    animated: true,
    style: { stroke: '#fbbf24', strokeWidth: 2 },
  },
];

let idCounter = 1;
function generateNodeId(type) {
  const prefixMap = {
    sensor: 'sensor',
    movingAverage: 'moving_avg',
    transform: 'moving_avg',
    threshold: 'threshold',
    alert: 'alert',
  };
  const prefix = prefixMap[type] || type;
  idCounter += 1;
  return `${prefix}_${Date.now().toString(36).slice(-4)}_${idCounter}`;
}

function getSavedLocalDraft(STORAGE_KEY) {
  try {
    if (typeof window === 'undefined') return null;
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.nodes)) {
        return parsed;
      }
    }
  } catch (err) {
    console.warn('Failed to parse localStorage workflow draft:', err);
  }
  return null;
}

export function useWorkflowState(accountOrState = {}, maybeInitialState = {}) {
  const isAccountString = typeof accountOrState === 'string';
  const account = isAccountString ? accountOrState : null;
  const initialState = isAccountString ? maybeInitialState : (accountOrState || {});

  const STORAGE_KEY = account ? 'nexusflow:draft:' + account : 'nexusflow_active_workflow_state';
  const localDraft = useMemo(() => getSavedLocalDraft(STORAGE_KEY), [STORAGE_KEY]);

  const [workflowId, setWorkflowId] = useState(
    initialState.workflowId || localDraft?.workflowId || null
  );
  const [name, setName] = useState(
    initialState.name || localDraft?.name || 'Turbine Temperature Monitoring'
  );
  const [description, setDescription] = useState(
    initialState.description ||
      localDraft?.description ||
      'Monitors turbine temperature with moving average and triggers alerts.'
  );
  const [isActive, setIsActive] = useState(
    initialState.isActive ?? (typeof localDraft?.isActive === 'boolean' ? localDraft.isActive : true)
  );

  const [nodes, setNodes] = useState(() => {
    const rawNodes = localDraft?.nodes?.length ? localDraft.nodes : (initialState.nodes || INITIAL_NODES);
    return rawNodes.map((n) => ({
      ...n,
      type: n.type === 'transform' ? 'movingAverage' : n.type,
    }));
  });

  const [edges, setEdges] = useState(
    localDraft?.edges?.length ? localDraft.edges : (initialState.edges || INITIAL_EDGES)
  );
  const [selectedNodeId, setSelectedNodeId] = useState(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState(null);
  const [isDirty, setIsDirty] = useState(localDraft?.isDirty ?? !workflowId);

  // Auto-sync circuit state to localStorage draft to prevent accidental loss
  useEffect(() => {
    try {
      if (typeof window !== 'undefined') {
        const payload = {
          workflowId,
          name,
          description,
          isActive,
          isDirty,
          nodes,
          edges,
        };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
      }
    } catch (e) {
      // Ignore quota errors
    }
  }, [STORAGE_KEY, workflowId, name, description, isActive, isDirty, nodes, edges]);

  // Handle node position / selection updates
  const onNodesChange = useCallback((changes) => {
    setNodes((nds) => applyNodeChanges(changes, nds));
    if (changes.some(change => change.type !== 'select' && change.type !== 'dimensions')) setIsDirty(true);
  }, []);

  // Handle edge changes / removal
  const onEdgesChange = useCallback((changes) => {
    setEdges((eds) => applyEdgeChanges(changes, eds));
    if (changes.some(change => change.type !== 'select')) setIsDirty(true);
  }, []);

  // Handle edge creation with visual validation
  const onConnect = useCallback(
    (params) => {
      if (isValidConnection(params, nodes, edges)) {
        setEdges((eds) =>
          addEdge(
            {
              ...params,
              type: 'smoothstep',
              animated: true,
              style: { stroke: '#38bdf8', strokeWidth: 2 },
            },
            eds
          )
        );
        setIsDirty(true);
      }
    },
    [nodes, edges]
  );

  // Add a new node to the canvas
  const addNode = useCallback((type, customPosition = null) => {
    const definition = registry.resolveNode(type);
    if (!definition) return null;
    const id = generateNodeId(type);
    const position = customPosition || {
      x: 180 + Math.floor(Math.random() * 160),
      y: 120 + Math.floor(Math.random() * 160),
    };

    let defaultData = {};
    switch (type) {
      case 'sensor':
        defaultData = {
          label: 'New Sensor Ingress',
          deviceId: 'TURBINE_01',
          field: 'temperature',
        };
        break;
      case 'movingAverage':
      case 'transform':
        defaultData = {
          label: 'Rolling Moving Avg',
          windowSize: 5,
          operation: 'SMA',
        };
        break;
      case 'threshold':
        defaultData = {
          label: 'Threshold Check',
          field: 'temperature',
          operator: '>',
          value: 80,
        };
        break;
      case 'alert':
        defaultData = {
          label: 'Alert Trigger',
          message: 'Warning: telemetry value threshold exceeded',
          severity: 'High',
        };
        break;
      default:
        defaultData = { label: definition.label, ...definition.defaults };
    }

    const newNode = {
      id,
      type: definition.type,
      position,
      data: defaultData,
    };

    setNodes((nds) => [...nds, newNode]);
    setSelectedNodeId(id);
    setSelectedEdgeId(null);
    setIsDirty(true);
    return newNode;
  }, []);

  // Duplicate an existing node
  const duplicateNode = useCallback(
    (nodeId) => {
      const sourceNode = nodes.find((n) => n.id === nodeId);
      if (!sourceNode) return null;

      const newId = generateNodeId(sourceNode.type);
      const clonedNode = {
        ...sourceNode,
        id: newId,
        position: {
          x: (sourceNode.position?.x ?? 100) + 40,
          y: (sourceNode.position?.y ?? 100) + 40,
        },
        data: {
          ...sourceNode.data,
          label: `${sourceNode.data?.label || sourceNode.type} (Copy)`,
        },
      };

      setNodes((nds) => [...nds, clonedNode]);
      setSelectedNodeId(newId);
      setSelectedEdgeId(null);
      setIsDirty(true);
      return clonedNode;
    },
    [nodes]
  );

  // Update data payload for a specific node
  const updateNodeData = useCallback((nodeId, partialData) => {
    setNodes((nds) =>
      nds.map((n) => {
        if (n.id === nodeId) {
          return {
            ...n,
            data: {
              ...n.data,
              ...partialData,
            },
          };
        }
        return n;
      })
    );
    setIsDirty(true);
  }, []);

  // Delete a specific node and its associated edges
  const deleteNode = useCallback((nodeId) => {
    setNodes((nds) => nds.filter((n) => n.id !== nodeId));
    setEdges((eds) => eds.filter((e) => e.source !== nodeId && e.target !== nodeId));
    setSelectedNodeId((curr) => (curr === nodeId ? null : curr));
    setIsDirty(true);
  }, []);

  // Delete a specific edge
  const deleteEdge = useCallback((edgeId) => {
    setEdges((eds) => eds.filter((e) => e.id !== edgeId));
    setSelectedEdgeId((curr) => (curr === edgeId ? null : curr));
    setIsDirty(true);
  }, []);

  // Delete whatever element is currently selected
  const deleteSelected = useCallback(() => {
    if (selectedNodeId) {
      deleteNode(selectedNodeId);
    } else if (selectedEdgeId) {
      deleteEdge(selectedEdgeId);
    }
  }, [selectedNodeId, selectedEdgeId, deleteNode, deleteEdge]);

  // Reset to initial template
  const resetWorkflow = useCallback(() => {
    setWorkflowId(null);
    setName('Turbine Temperature Monitoring');
    setDescription('Monitors turbine temperature with moving average and triggers alerts.');
    setIsActive(true);
    setNodes(INITIAL_NODES);
    setEdges(INITIAL_EDGES);
    setSelectedNodeId(null);
    setSelectedEdgeId(null);
    setIsDirty(true);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch (e) {}
  }, []);

  // Load a workflow structure
  const loadWorkflow = useCallback((workflowData) => {
    const id = workflowData._id || workflowData.workflowId;
    setWorkflowId(id || null);
    if (workflowData.name) setName(workflowData.name);
    if ('description' in workflowData && workflowData.description !== undefined) {
      setDescription(workflowData.description);
    }
    setIsActive(workflowData.isActive ?? true);
    if (Array.isArray(workflowData.nodes)) {
      setNodes(
        workflowData.nodes.map((n) => ({
          ...n,
          type: n.type === 'transform' ? 'movingAverage' : n.type,
        }))
      );
    }
    if (Array.isArray(workflowData.edges)) setEdges(workflowData.edges);
    setSelectedNodeId(null);
    setSelectedEdgeId(null);
    setIsDirty(!id);
  }, []);

  const markSaved = useCallback((savedId) => {
    if (savedId) setWorkflowId(savedId);
    setIsDirty(false);
  }, []);

  // Selected node object
  const selectedNode = useMemo(
    () => nodes.find((n) => n.id === selectedNodeId) || null,
    [nodes, selectedNodeId]
  );

  // Validation report
  const validation = useMemo(
    () => validateWorkflow({ workflowId, name, nodes, edges }),
    [workflowId, name, nodes, edges]
  );

  return {
    hasLocalDraft: Boolean(localDraft),
    workflowId,
    setWorkflowId,
    name,
    setName,
    description,
    setDescription,
    isActive,
    setIsActive,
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
  };
}
