import { useState, useEffect } from '../../core/hooks/index.js';

const MENU_ITEMS = [
    { type: 'paragraph', label: 'Paragraph', icon: 'T', metadata: {} },
    { type: 'heading', label: 'Heading 1', icon: 'H1', metadata: { level: 1 } },
    { type: 'heading', label: 'Heading 2', icon: 'H2', metadata: { level: 2 } },
    { type: 'heading', label: 'Heading 3', icon: 'H3', metadata: { level: 3 } },
    { type: 'todo', label: 'Todo', icon: '☐', metadata: {} },
];

export default function SlashMenu({ position, filter, onSelect, onClose }) {
    const [selectedIndex, setSelectedIndex] = useState(0);

    const filtered = MENU_ITEMS.filter(item =>
        item.label.toLowerCase().includes((filter || '').toLowerCase())
    );

    // 필터 변경 시 선택 인덱스 리셋
    useEffect(() => {
        setSelectedIndex(0);
    }, [filter]);

    useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.key === 'ArrowDown') {
                e.preventDefault();
                e.stopImmediatePropagation();
                setSelectedIndex(i => (i + 1) % (filtered.length || 1));
            } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                e.stopImmediatePropagation();
                setSelectedIndex(i => (i - 1 + (filtered.length || 1)) % (filtered.length || 1));
            } else if (e.key === 'Enter') {
                e.preventDefault();
                e.stopImmediatePropagation();
                if (filtered.length > 0) {
                    const item = filtered[selectedIndex] || filtered[0];
                    onSelect(item.type, item.metadata);
                }
            } else if (e.key === 'Escape') {
                e.preventDefault();
                e.stopImmediatePropagation();
                onClose();
            }
        };

        document.addEventListener('keydown', handleKeyDown, true);
        return () => document.removeEventListener('keydown', handleKeyDown, true);
    }, [filtered.length, selectedIndex]);

    if (filtered.length === 0) {
        return (
            <div className="slash-menu" style={{
                top: `${position.top}px`,
                left: `${position.left}px`
            }}>
                <div className="slash-menu-empty">No results</div>
            </div>
        );
    }

    return (
        <div className="slash-menu" style={{
            top: `${position.top}px`,
            left: `${position.left}px`
        }}>
            {filtered.map((item, i) => (
                <div
                    className={`slash-menu-item${i === selectedIndex ? ' selected' : ''}`}
                    onMouseDown={(e) => {
                        e.preventDefault();
                        onSelect(item.type, item.metadata);
                    }}
                    onMouseEnter={() => setSelectedIndex(i)}
                >
                    <span className="slash-menu-item-icon">{item.icon}</span>
                    <span className="slash-menu-item-label">{item.label}</span>
                </div>
            ))}
        </div>
    );
}
