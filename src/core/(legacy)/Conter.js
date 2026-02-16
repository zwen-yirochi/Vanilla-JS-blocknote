import Component from "./Component";

class Counter extends Component {
    constructor(targetElement) {
        super(targetElement);
        this.state = { count: 0 };
    }

    template() {
        return `
            <div>
                <span>Count: ${this.state.count}</span>
                <button>+</button>
            </div>
        `;
    }

    setEvent() {
        this.targetElement.querySelector('button')
            .addEventListener('click', () => {
                this.setState({ count: this.state.count + 1 });
            });
    }
}

new Counter(document.querySelector('#app'));