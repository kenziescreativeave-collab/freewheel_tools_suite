import { CATEGORIES } from '../../data/tools.js';

const categoryLabel = (id) => CATEGORIES.find((c) => c.id === id)?.label ?? '';

export default function ToolGrid({ tools, onOpen }) {
  if (!tools.length) {
    return <p className="empty-state muted">No tools match your search.</p>;
  }
  return (
    <div className="tool-grid">
      {tools.map((tool) => (
        <button key={tool.id} type="button" className="tool-card" onClick={() => onOpen(tool.id)}>
          <span className="tool-card-icon" aria-hidden="true">
            {tool.icon}
          </span>
          <span className="tool-card-category">{categoryLabel(tool.category)}</span>
          <span className="tool-card-name">{tool.name}</span>
          <span className="tool-card-desc">{tool.description}</span>
        </button>
      ))}
    </div>
  );
}
