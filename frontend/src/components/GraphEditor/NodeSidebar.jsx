import { MachineArt, equipment } from './FactoryEquipment';
import registry from 'nexusflow-nodes';
import React, { useState, useMemo } from 'react';
import {
  Plus,
  ChevronLeft,
  ChevronRight,
  Layers,
  Search,
  GripVertical,
} from 'lucide-react';

export default function NodeSidebar({ onAddNode }) {
  const [isCollapsed, setIsCollapsed] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  const filteredNodes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return registry.definitions.filter(
      (n) => [n.label, n.type, n.description, n.category].some(term => term.toLowerCase().includes(q))
    );
  }, [searchQuery]);

  const onDragStart = (event, nodeType) => {
    event.dataTransfer.setData('application/reactflow', nodeType);
    event.dataTransfer.effectAllowed = 'move';
  };

  return (
    <aside
      className={`relative z-10 flex flex-col border-r border-slate-800/90 bg-slate-900/95 backdrop-blur-md transition-all duration-200 select-none ${
        isCollapsed ? 'w-14' : 'w-72'
      }`}
    >
      {/* Header */}
      <div className="flex h-14 items-center justify-between border-b border-slate-800/80 px-3.5">
        {!isCollapsed && (
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-cyan-950/80 text-cyan-400 border border-cyan-800/80">
              <Layers className="w-4 h-4" />
            </div>
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-white">
                Equipment rack
              </span>
              <p className="text-[10px] text-slate-400">Place machines on the floor</p>
            </div>
          </div>
        )}
        <button
          onClick={() => setIsCollapsed(!isCollapsed)}
          className="ml-auto p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition"
          title={isCollapsed ? 'Expand library' : 'Collapse library'}
          aria-expanded={!isCollapsed}
        >
          {isCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </button>
      </div>

      {/* Search Input */}
      {!isCollapsed && (
        <div className="p-3 border-b border-slate-800/60">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Filter node library" placeholder="Find equipment…"
              className="w-full bg-slate-950/80 border border-slate-800 rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-200 placeholder-slate-600 focus:outline-none focus:border-cyan-500 transition"
            />
          </div>
        </div>
      )}

      {/* Node Cards List */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
        {filteredNodes.map((node) => {
          if (isCollapsed) {
            return (
              <button
                key={node.type}
                draggable onDragStart={(e) => onDragStart(e, node.type)}
                onClick={() => onAddNode(node.type)}
                className="w-full p-2.5 flex items-center justify-center rounded-xl border border-slate-800 bg-slate-950/60 hover:bg-slate-800 transition"
                aria-label={`Add ${equipment[node.type][0]}`}
                title={`Add ${equipment[node.type][0]}`}
              >
                <MachineArt type={node.type} />
              </button>
            );
          }

          return (
            <div
              key={node.type}
              draggable
              onDragStart={(e) => onDragStart(e, node.type)}
              className="group flex items-center gap-2.5 p-3 rounded-xl border border-slate-700 hover:border-amber-400 bg-slate-950/50 cursor-grab active:cursor-grabbing transition shadow-sm"
            >
              <div className="text-slate-600 group-hover:text-slate-400 transition-colors">
                <GripVertical className="w-3.5 h-3.5" />
              </div>

              <div className="p-2 rounded-lg bg-slate-950 border border-slate-800/80">
                <MachineArt type={node.type} />
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-1">
                  <h4 className="text-xs font-semibold text-slate-100 group-hover:text-white truncate">
                    {equipment[node.type][0]}
                  </h4>
                  <span className="text-[9px] font-mono uppercase px-1.5 py-0.5 rounded-full bg-slate-950 text-slate-400 border border-slate-800 font-semibold">
                    {node.category}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 mt-0.5">{node.description}</p>
              </div>

              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onAddNode(node.type);
                }}
                className="opacity-70 group-hover:opacity-100 p-1.5 hover:bg-slate-800 text-slate-300 hover:text-white rounded-lg transition"
                title={`Add ${equipment[node.type][0]}`}
                aria-label={`Add ${equipment[node.type][0]}`}
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </aside>
  );
}

