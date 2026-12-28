import type { ObjectDirective } from "vue";

interface Options {
  /** What it follows the mouse to. Without it, it only goes where it rests. */
  items?: string;
  /** Where it rests. */
  active: string;
}

const LIST: Options = {
  items: ".v-list-item",
  active: ".v-list-item--active",
};

/** One highlight for a whole list, which glides from item to item. */
class Glide {
  options = LIST;
  private readonly bubble = document.createElement("div");
  private readonly resize = new ResizeObserver(() => this.move());
  private hovered: Element | null = null;

  constructor(private readonly root: HTMLElement) {
    this.bubble.className = "bubble";
    this.bubble.setAttribute("aria-hidden", "true");
    root.classList.add("glides");
    root.prepend(this.bubble);
    root.addEventListener("pointerover", this.onOver);
    root.addEventListener("pointerleave", this.onLeave);
    this.resize.observe(root);
  }

  move() {
    // Vue sets the whole class when one of its own classes changes.
    this.root.classList.add("glides");
    const item = this.target();
    const { style, classList } = this.bubble;
    if (!item) {
      classList.remove("shown");
      return;
    }

    // Measured without transforms, so an item that still moves counts as there.
    let [left, top] = [0, 0];
    let element: Element | null = item;
    while (element instanceof HTMLElement && element !== this.root) {
      left += element.offsetLeft;
      top += element.offsetTop;
      element = element.offsetParent;
    }
    const isNew = !classList.contains("shown");
    if (isNew) classList.add("still");
    style.width = `${item.offsetWidth}px`;
    style.height = `${item.offsetHeight}px`;
    style.transform = `translate(${left}px, ${top}px)`;
    style.borderRadius = getComputedStyle(item).borderRadius;
    if (isNew) {
      // It fades in where it is needed instead of flying in from a corner.
      void this.bubble.offsetWidth;
      classList.remove("still");
    }
    classList.add("shown");
  }

  stop() {
    this.resize.disconnect();
    this.root.removeEventListener("pointerover", this.onOver);
    this.root.removeEventListener("pointerleave", this.onLeave);
  }

  private target() {
    const canHold = (item: Element | null): item is HTMLElement =>
      item instanceof HTMLElement &&
      this.root.contains(item) &&
      !item.closest(".items-leave-active");
    if (canHold(this.hovered)) return this.hovered;
    return [...this.root.querySelectorAll(this.options.active)].find(canHold);
  }

  private readonly onOver = ({ target, pointerType }: PointerEvent) => {
    if (pointerType !== "mouse" || !(target instanceof Element)) return;
    const { items } = this.options;
    const item = items ? target.closest(items) : null;
    if (!item || item === this.hovered) return;
    this.hovered = item;
    this.move();
  };

  private readonly onLeave = () => {
    this.hovered = null;
    this.move();
  };
}

const glides = new WeakMap<HTMLElement, Glide>();

export const vGlide: ObjectDirective<HTMLElement, Options | undefined> = {
  mounted(root, { value }) {
    const glide = new Glide(root);
    glide.options = value ?? LIST;
    glides.set(root, glide);
    glide.move();
  },
  updated(root, { value }) {
    const glide = glides.get(root);
    if (!glide) return;
    glide.options = value ?? LIST;
    glide.move();
  },
  beforeUnmount(root) {
    glides.get(root)?.stop();
  },
};
