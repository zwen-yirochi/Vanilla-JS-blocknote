import { memo } from "../../core/hooks/index.js";

function TodoList({ todos, onToggle, onDelete }) {
	const totalCount = todos.length;
	const doneCount = todos.filter((t) => t.done).length;

	if (totalCount === 0) {
		return (
			<div className="empty">
				<div style={{ fontSize: 64, marginBottom: 20 }}>🎉</div>
				<div>할 일이 없습니다!</div>
			</div>
		);
	}

	return (
		<div>
			<div className="todo-stats">
				<span>📊 전체: {totalCount}</span>
				<span>✅ 완료: {doneCount}</span>
				<span>🔥 진행중: {totalCount - doneCount}</span>
			</div>
			<ul className="todo-list">
				{todos.map((todo) => (
					<li
						key={todo.id}
						className={`todo-item ${todo.done ? "done" : ""}`}
					>
						<input
							type="checkbox"
							className="todo-checkbox"
							checked={todo.done}
							onChange={() => onToggle(todo.id)}
						/>
						<span>{todo.text}</span>
						<button
							className="delete-btn"
							onClick={() => onDelete(todo.id)}
						>
							🗑️
						</button>
					</li>
				))}
			</ul>
		</div>
	);
}

export default memo(TodoList);
