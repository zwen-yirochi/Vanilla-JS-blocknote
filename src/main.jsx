import TodoApp from "./components/TodoApp/index.jsx";
import { render } from "./core/vdom/workLoop.js";

render(<TodoApp />, document.getElementById("root"));
