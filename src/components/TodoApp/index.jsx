import { useState, useCallback, useRef } from "../../core/hooks/index.js";
import TodoInput from "./TodoInput.jsx";
import TodoList from "./TodoList.jsx";

function TodoApp() {
	const [todos, setTodos] = useState([
		{ id: 1, text: "Virtual DOM 이해하기", done: true },
		{ id: 2, text: "useState 구현하기", done: false },
		{ id: 3, text: "Reconciliation 구현하기", done: false },
	]);
	const nextIdRef = useRef(4);

	// useCallback + functional setState로 참조 안정성 확보
	// → memo(TodoInput)가 onAdd 참조가 같으면 bailout 가능
	const handleAddTodo = useCallback((text) => {
		const id = nextIdRef.current++;
		setTodos((prev) => [...prev, { id, text, done: false }]);
	}, []);

	const handleToggleTodo = useCallback((id) => {
		setTodos((prev) =>
			prev.map((todo) =>
				todo.id === id ? { ...todo, done: !todo.done } : todo
			)
		);
	}, []);

	const handleDeleteTodo = useCallback((id) => {
		setTodos((prev) => prev.filter((todo) => todo.id !== id));
	}, []);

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
