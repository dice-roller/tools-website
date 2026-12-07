<script setup lang="ts">
import type { TabsItem } from "@nuxt/ui";
import {
  breakpointsTailwind,
  useBreakpoints,
  useLocalStorage,
  useWindowSize,
} from "@vueuse/core";
import {
  gameExamples,
  notationExamples,
  type PlaygroundExample,
} from "~/data/playground-examples";

const emit = defineEmits<{
  select: [example: PlaygroundExample];
  focusRoll: [event: Event];
}>();

const open = ref(false);
let focusRollOnClose = false;
const activeTab = useLocalStorage("playground-examples-tab", "notation", {
  initOnMounted: true,
});
const search = ref("");
const searchId = useId();
const heading = useTemplateRef<HTMLElement>("heading");
const desktop = useBreakpoints(breakpointsTailwind).greaterOrEqual("md");
const { height } = useWindowSize({ type: "visual" });
const compact = computed(() => height.value < 480);
const fullscreen = computed(() => !desktop.value || compact.value);

const tabs: TabsItem[] = [
  { label: "Notation", value: "notation" },
  { label: "Game systems", value: "games" },
];

const groups = computed(() =>
  activeTab.value === "games" ? gameExamples : notationExamples,
);
const filteredGroups = computed(() => {
  const query = search.value.trim().toLowerCase();
  if (!query) return groups.value;

  return groups.value
    .map((group) => ({
      ...group,
      examples: [group.label, ...(group.aliases ?? [])].some((name) =>
        name.toLowerCase().includes(query),
      )
        ? group.examples
        : group.examples.filter(({ label, notation }) =>
            [label, notation].some((value) =>
              value.toLowerCase().includes(query),
            ),
          ),
    }))
    .filter((group) => group.examples.length);
});
const resultCount = computed(() =>
  filteredGroups.value.reduce(
    (total, group) => total + group.examples.length,
    0,
  ),
);

watch(activeTab, () => {
  search.value = "";
});
watch(open, (isOpen) => {
  if (isOpen) {
    search.value = "";
    focusRollOnClose = false;
  }
});

function focusOnOpen(event: Event) {
  if (!heading.value) return;
  event.preventDefault();
  heading.value.focus({ preventScroll: true });
}

function focusOnClose(event: Event) {
  if (focusRollOnClose) {
    focusRollOnClose = false;
    emit("focusRoll", event);
  }
}

const modalContent = computed(() => ({
  onOpenAutoFocus: focusOnOpen,
  onCloseAutoFocus: focusOnClose,
  // The visual viewport shrinks when a mobile keyboard opens, even when the
  // layout viewport does not. Keep the modal within the visible height.
  style:
    fullscreen.value && Number.isFinite(height.value) && height.value > 0
      ? { height: `${height.value}px`, maxHeight: `${height.value}px` }
      : undefined,
}));

function selectExample(example: PlaygroundExample) {
  focusRollOnClose = true;
  open.value = false;
  emit("select", example);
}
</script>

<template>
  <UModal
    v-model:open="open"
    title="Roll examples"
    description="Choose an example to load its notation. Use Roll dice when you’re ready."
    :fullscreen="fullscreen"
    :content="modalContent"
    :ui="{
      content: fullscreen
        ? 'min-h-0 motion-reduce:animate-none'
        : 'h-[min(44rem,calc(100dvh-2rem))] max-w-2xl motion-reduce:animate-none',
      overlay: 'motion-reduce:animate-none',
      header: 'shrink-0',
      close: 'min-h-11 min-w-11 justify-center',
      body: compact
        ? 'min-h-0 overflow-y-auto'
        : 'flex min-h-0 flex-col overflow-hidden',
    }"
  >
    <UButton
      label="Examples"
      icon="i-lucide-book-open"
      type="button"
      color="neutral"
      variant="outline"
    />
    <template #title>
      <span ref="heading" tabindex="-1">Roll examples</span>
    </template>
    <template #body>
      <UTabs
        v-model="activeTab"
        :items="tabs"
        :class="compact ? 'w-full' : 'min-h-0 w-full flex-1'"
        :ui="{
          list: 'shrink-0',
          trigger:
            'min-h-11 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
          content: compact ? 'space-y-3' : 'flex min-h-0 flex-1 flex-col gap-3',
        }"
      >
        <template #content>
          <div class="shrink-0 space-y-2">
            <label :for="searchId" class="block text-sm font-medium">
              {{
                activeTab === "games"
                  ? "Search games or rolls"
                  : "Search notation examples"
              }}
            </label>
            <UInput
              :id="searchId"
              v-model="search"
              type="search"
              icon="i-lucide-search"
              autocomplete="off"
              size="lg"
              class="w-full"
            />
            <p role="status" class="text-sm text-muted">
              {{ resultCount }} {{ resultCount === 1 ? "example" : "examples" }}
            </p>
          </div>
          <div
            :class="
              compact
                ? 'space-y-4'
                : 'min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain p-1'
            "
          >
            <p v-if="!groups.length" class="text-sm text-muted">
              Game-specific examples are coming soon.
            </p>
            <p v-else-if="!filteredGroups.length" class="text-sm text-muted">
              No matching examples found.
            </p>
            <section
              v-for="(group, index) in filteredGroups"
              :key="group.label"
            >
              <h3
                :id="`${searchId}-group-${index}`"
                class="mb-1 text-sm font-semibold text-highlighted"
              >
                {{ group.label }}
              </h3>
              <ul
                :aria-labelledby="`${searchId}-group-${index}`"
                class="divide-y divide-default"
              >
                <li v-for="example in group.examples" :key="example.label">
                  <button
                    type="button"
                    data-testid="playground-example"
                    class="flex min-h-11 w-full items-center justify-between gap-3 rounded-md p-2 text-start hover:bg-elevated focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
                    @click="selectExample(example)"
                  >
                    <span class="min-w-0 space-y-1">
                      <span class="block text-sm font-medium text-highlighted">
                        {{ example.label }}
                      </span>
                      <code class="block text-sm wrap-anywhere text-muted">{{
                        example.notation
                      }}</code>
                      <span
                        v-if="example.description"
                        class="block text-sm text-muted"
                      >
                        {{ example.description }}
                      </span>
                      <span
                        v-if="example.data !== undefined"
                        data-testid="example-data-info"
                        class="flex items-start gap-1.5 text-xs text-warning"
                      >
                        <UIcon
                          name="i-lucide-braces"
                          class="mt-0.5 size-4 shrink-0"
                          aria-hidden="true"
                        />
                        <span>
                          Includes variable data. Selecting this example will
                          overwrite existing variable data.
                        </span>
                      </span>
                    </span>
                    <UIcon
                      name="i-lucide-chevron-right"
                      class="size-4 shrink-0 text-muted"
                      aria-hidden="true"
                    />
                  </button>
                </li>
              </ul>
            </section>
          </div>
        </template>
      </UTabs>
    </template>
  </UModal>
</template>
