<template>
  <div ref="root" class="layer" aria-hidden="true" :style="layer">
    <template v-for="{ id, color, name, place, isNearEnd } in shown" :key="id">
      <span
        v-for="(box, i) in place.selection"
        :key="i"
        class="selection"
        :style="{ ...styleOf(box), width: `${box.width}px`, background: color }"
      ></span>
      <span
        class="caret"
        :style="{ ...styleOf(place.caret), background: color }"
      >
        <!-- A new key plays the animation again, so the name shows on every move. -->
        <span
          :key="`${place.caret.left} ${place.caret.top}`"
          class="name"
          :class="{
            below: place.caret.top < 18,
            leftward: isNearEnd,
          }"
          :style="{ background: color }"
          >{{ name }}</span
        >
      </span>
    </template>
  </div>
</template>

<script setup lang="ts">
import * as Y from "yjs";
import { type Box, type CaretPlace, locate } from "~/lib/notes/caret";
import type { NoteDocument } from "~/lib/notes/document";
import { colorOf, nameOf } from "~/lib/notes/people";
import type { PresentPeer } from "~/lib/notes/presence";

const props = defineProps<{
  textarea: HTMLTextAreaElement | null;
  note: NoteDocument | undefined;
  content: string;
  peers: PresentPeer[];
}>();

interface Shown {
  id: string;
  color: string;
  name: string;
  place: CaretPlace;
  /** Too close to the right edge for the name to fit. */
  isNearEnd: boolean;
}

const myId = useAuth().user?.id;
const shown = shallowRef<Shown[]>([]);
const root = ref<HTMLElement>();
const layer = ref({});
/** A caret can arrive before the text it is in. It waits at its last place. */
const lastKnown = new Map<string, [number, number]>();

function rangeOf({ id, cursor }: PresentPeer) {
  if (!cursor || !props.note) return null;
  try {
    const [start, end] = [cursor.start, cursor.end].map((anchor) =>
      props.note!.indexOf("content", Y.createRelativePositionFromJSON(anchor)),
    );
    if (start != null && end != null) lastKnown.set(id, [start, end]);
  } catch {
    return null;
  }
  return lastKnown.get(id) ?? null;
}

function draw() {
  const area = props.textarea;
  if (!area) return;
  let [left, top] = [0, 0];
  let element: Element | null = area;
  while (
    element instanceof HTMLElement &&
    element !== root.value?.offsetParent
  ) {
    left += element.offsetLeft;
    top += element.offsetTop;
    element = element.offsetParent;
  }
  layer.value = {
    left: `${left}px`,
    top: `${top}px`,
    width: `${area.offsetWidth}px`,
    height: `${area.offsetHeight}px`,
  };
  shown.value = props.peers.flatMap((peer) => {
    const range = rangeOf(peer);
    if (!range) return [];
    const place = locate(area, ...range);
    return {
      id: peer.id,
      color: colorOf(peer),
      name: nameOf(peer, myId),
      place,
      isNearEnd: place.caret.left > area.clientWidth / 2,
    };
  });
}

const styleOf = ({ left, top, height }: Box) => ({
  transform: `translate(${left}px, ${top}px)`,
  height: `${height}px`,
});

watch(() => [props.peers, props.content, props.note], draw, { flush: "post" });

const resize = new ResizeObserver(draw);
watch(
  () => props.textarea,
  (area, previous) => {
    previous?.removeEventListener("scroll", draw);
    resize.disconnect();
    if (!area) return;
    area.addEventListener("scroll", draw, { passive: true });
    resize.observe(area);
  },
  { immediate: true },
);
onBeforeUnmount(() => {
  props.textarea?.removeEventListener("scroll", draw);
  resize.disconnect();
});
</script>

<style scoped>
.layer {
  position: absolute;
  overflow: hidden;
  pointer-events: none;
}

.selection,
.caret {
  position: absolute;
  top: 0;
  left: 0;
}

.selection {
  opacity: 0.3;
}

.caret {
  width: 2px;
}

.name {
  position: absolute;
  bottom: 100%;
  left: 0;
  padding: 0 4px;
  border-radius: 3px;
  color: #0f172a;
  font-size: 11px;
  line-height: 16px;
  white-space: nowrap;
  animation: fade 0.3s 2.5s forwards;
}

.name.below {
  top: 100%;
  bottom: auto;
}

.name.leftward {
  right: 0;
  left: auto;
}

@keyframes fade {
  to {
    opacity: 0;
  }
}
</style>
