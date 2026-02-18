import { memo } from "../../core/hooks/index.js";
import TodoItem from "./TodoItem.jsx";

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
					<TodoItem
						key={todo.id}
						todo={todo}
						onToggle={onToggle}
						onDelete={onDelete}
					/>
				))}
			</ul>
		</div>
	);
}

export default memo(TodoList);
