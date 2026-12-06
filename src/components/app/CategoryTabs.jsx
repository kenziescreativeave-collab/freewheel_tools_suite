export default function CategoryTabs({ categories, active, counts, onSelect }) {
  return (
    <nav className="category-tabs" role="tablist" aria-label="Tool categories">
      {categories.map((cat) => (
        <button
          key={cat.id}
          type="button"
          role="tab"
          aria-selected={active === cat.id}
          className={`category-tab ${active === cat.id ? 'is-active' : ''}`}
          onClick={() => onSelect(cat.id)}
        >
          {cat.label} <span className="tab-count">({counts[cat.id] ?? 0})</span>
        </button>
      ))}
    </nav>
  );
}
