import { useState } from "../../core/hooks/useState.js";
import TodoInput from "./TodoInput.jsx";
import TodoList from "./TodoList.jsx";

function TodoApp() {
	const [todos, setTodos] = useState([
		{ id: 1, text: "Virtual DOM 이해하기", done: true },
		{ id: 2, text: "useState 구현하기", done: false },
		{ id: 3, text: "Reconciliation 구현하기", done: false },
	]);
	const [nextId, setNextId] = useState(4);

	const handleAddTodo = (text) => {
		setTodos([...todos, { id: nextId, text, done: false }]);
		setNextId(nextId + 1);
	};

	const handleToggleTodo = (id) => {
		setTodos(
			todos.map((todo) =>
				todo.id === id ? { ...todo, done: !todo.done } : todo
			)
		);
	};

	const handleDeleteTodo = (id) => {
		setTodos(todos.filter((todo) => todo.id !== id));
	};

	return (
		<div className="todo-app">
			<h1>📝 Todo List</h1>
			<TodoInput onAdd={handleAddTodo} />
			<TodoList
				todos={todos}
				onToggle={handleToggleTodo}
				onDelete={handleDeleteTodo}
			/>
		</div>
	);
}

export default TodoApp;
