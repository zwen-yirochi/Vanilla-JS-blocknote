import { useState, memo } from "../../core/hooks/index.js";

function TodoInput({ onAdd }) {
	const [value, setValue] = useState("");

	const handleAdd = () => {
		const text = value.trim();
		if (text) {
			onAdd(text);
			setValue("");
		}
	};

	return (
		<div className="todo-input">
			<input
				id="todo-input"
				type="text"
				placeholder="할 일을 입력하세요..."
				value={value}
				onInput={(e) => setValue(e.target.value)}
				onKeyDown={(e) => {
					if (e.key === "Enter") handleAdd();
				}}
			/>
			<button onClick={handleAdd}>추가</button>
		</div>
	);
}

export default memo(TodoInput);
