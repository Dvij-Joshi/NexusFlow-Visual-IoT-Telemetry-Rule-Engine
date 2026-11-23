# NexusFlow Node Development Kit (NDK): Canvas Extensibility Manual

## 1. Overview
The **Node Development Kit (NDK)** enables developers to extend NexusFlow by authoring custom nodes that plug seamlessly into the React Flow canvas, the sidebar palette, the inspector panel, and the RxJS backend stream compiler.

---

## 2. Node Anatomy & Core Contracts
Every custom node in NexusFlow must implement four standard integration surfaces:

1. **Canvas Component (`src/components/CustomNodes/<NodeName>Node.jsx`):** Renders the visual card, handles, status badges, and inline preview.
2. **Sidebar Descriptor (`src/components/GraphEditor/NodeSidebar.jsx`):** Defines the icon, title, category badge, and drag-and-drop registration.
3. **Property Inspector Form (`src/components/GraphEditor/NodeConfigPanel.jsx`):** Supplies the configuration inputs and schema validation.
4. **Serialization & Validation Rules (`src/utils/workflowValidator.js` & `workflowSerializer.js`):** Enforces graph integrity and canonical JSON export.

---

## 3. Handle Architecture & Connection Rules

### 3.1 Handle Positioning & Semantics
Handles define where edges attach to a node. NexusFlow follows strict directional conventions:
- **Left Handle (`Position.Left`):** Input ingress (`type="target"`, `id="in"`).
- **Right Handle (`Position.Right`):** Output egress (`type="source"`, `id="out"`).

```jsx
import React, { memo } from 'react';
import { Handle, Position } from '@xyflow/react';

function CustomNode({ data, selected }) {
  return (
    <div className={`relative min-w-[200px] rounded-xl border bg-slate-900/95 p-3 backdrop-blur-md transition shadow-xl ${
      selected ? 'border-cyan-400 ring-2 ring-cyan-500/30' : 'border-slate-800'
    }`}>
      {/* Ingress Target Handle */}
      <Handle
        type="target"
        position={Position.Left}
        id="in"
        className="!w-3 !h-3 !bg-slate-700 !border-2 !border-cyan-400 !-left-1.5 hover:!scale-125 transition"
      />

      {/* Node Header */}
      <div className="flex items-center gap-2 pb-2 border-b border-slate-800/80">
        <span className="text-xs font-bold text-white">{data.label || 'Custom Node'}</span>
      </div>

      {/* Node Body / Live Status */}
      <div className="pt-2 text-[11px] text-slate-400">
        Value: <span className="font-mono text-cyan-300 font-semibold">{data.paramValue ?? 'Default'}</span>
      </div>

      {/* Egress Source Handle */}
      <Handle
        type="source"
        position={Position.Right}
        id="out"
        className="!w-3 !h-3 !bg-slate-700 !border-2 !border-cyan-400 !-right-1.5 hover:!scale-125 transition"
      />
    </div>
  );
}

export default memo(CustomNode);
```

---

## 4. Design System Guidelines (`ui-ux-pro-max`)
To maintain a cohesive, high-density industrial control room visual aesthetic, custom nodes must adhere to NexusFlow's design token conventions:

| Category | Tailwind CSS Color Tokens | Border / Glow |
|---|---|---|
| **Ingress (Sensor)** | `cyan-400` / `bg-cyan-950/40` | `border-cyan-800` / `shadow-cyan-950/50` |
| **Transform (Window/Math)** | `indigo-400` / `bg-indigo-950/40` | `border-indigo-800` / `shadow-indigo-950/50` |
| **Condition (Threshold/Logic)** | `amber-400` / `bg-amber-950/40` | `border-amber-800` / `shadow-amber-950/50` |
| **Action (Alert/Sink)** | `rose-400` / `bg-rose-950/40` | `border-rose-800` / `shadow-rose-950/50` |

---

## 5. Integrating with `NodeConfigPanel`
When a node is clicked on the canvas, `FlowCanvas` sets `selectedNode` and displays `NodeConfigPanel`. To add form fields for a new node:

```jsx
{node.type === 'myCustomNode' && (
  <div className="space-y-4">
    <div>
      <label htmlFor="cfg-custom-param" className="block text-xs font-medium text-slate-400 mb-1">
        Custom Parameter
      </label>
      <input
        id="cfg-custom-param"
        type="number"
        value={node.data?.paramValue ?? 10}
        onChange={(e) => onUpdate(node.id, { paramValue: Number(e.target.value) })}
        className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white focus:border-cyan-500 focus:outline-none font-mono"
      />
    </div>
  </div>
)}
```

---

## 6. Testing & Validation Checklist
Before releasing any new node type:
1. **Self-Connection Test:** Verify `isValidConnection` rejects connecting the node to itself.
2. **Duplicate Edge Test:** Verify duplicate edges between identical handles are blocked.
3. **Serialization Roundtrip:** Ensure `serializeWorkflow()` captures all configuration fields cleanly without leaking internal React Flow properties.
4. **Unit Test Coverage:** Add automated assertions in `frontend/src/utils/__tests__/workflow.test.js`.
