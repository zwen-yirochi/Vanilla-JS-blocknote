import { memo } from "../../core/hooks/index.js";

function TodoItem({ todo, onToggle, onDelete }) {
	return (
		<li className={`todo-item ${todo.done ? "done" : ""}`}>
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
	);
}

export default memo(TodoItem);
