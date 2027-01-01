<script setup lang="ts">
import { LoadingRegion, SkeletonCircle, SkeletonText } from '@dotquilt/vue';
import { computed, onMounted, onUnmounted, ref, watchEffect } from 'vue';

interface Person {
  id: string;
  name: string;
  role: string;
}

/** One page of the list. Without people or an error it is still loading. */
interface Page {
  number: number;
  people?: Person[];
  more?: boolean;
  failed?: boolean;
}

async function fetchPage(number: number, signal: AbortSignal) {
  const response = await fetch(`/api/people?page=${number}`, { signal });
  if (!response.ok) throw new Error(`Request failed: ${response.status}`);
  return (await response.json()) as { people: Person[]; more: boolean };
}

const pages = ref<Page[]>([{ number: 1 }]);
const button = ref<HTMLButtonElement>();
const last = computed(() => pages.value[pages.value.length - 1] as Page);
const loading = computed(() => !last.value.people && !last.value.failed);
const count = computed(() =>
  pages.value.reduce((sum, page) => sum + (page.people?.length ?? 0), 0),
);
const request = new AbortController();

/** Loads a page in the last place: a new one, or the one that failed. */
function load(number: number) {
  const settle = (answer: Omit<Page, 'number'>) => {
    if (request.signal.aborted) return;
    pages.value.splice(number - 1, 1, { number, ...answer });
  };
  pages.value.splice(number - 1, 1, { number });
  fetchPage(number, request.signal).then(settle, () =>
    settle({ failed: true }),
  );
}

function showMore() {
  if (last.value.failed) load(last.value.number);
  else if (last.value.more) load(last.value.number + 1);
}

// Loads the next page before the button is reached. Leave this out for a list
// that only grows when people ask.
watchEffect(
  (onCleanup) => {
    if (!last.value.more || !button.value) return;
    const near = new IntersectionObserver(
      ([entry]) => entry?.isIntersecting && showMore(),
      { rootMargin: '300px' },
    );
    near.observe(button.value);
    onCleanup(() => near.disconnect());
  },
  { flush: 'post' },
);

onMounted(() => load(1));
onUnmounted(() => request.abort());
</script>

<template>
  <section>
    <p role="status">{{ count ? `${count} people` : '' }}</p>
    <!-- A region for each page, so the rows above a new one never move. -->
    <div class="pages">
      <LoadingRegion
        v-for="page in pages"
        :key="page.number"
        :aria-label="`People, page ${page.number}`"
        :state="page.people || page.failed ? 'ready' : 'pending'"
        :timing="page.failed ? { duration: 0 } : undefined"
      >
        <template #placeholder>
          <ul class="people">
            <li v-for="row in 5" :key="row" class="person">
              <SkeletonCircle style="width: 40px" />
              <SkeletonText :lines="2" />
            </li>
          </ul>
        </template>
        <p v-if="page.failed" role="alert">We couldn’t load more people.</p>
        <ul v-else class="people">
          <li v-for="person in page.people" :key="person.id" class="person">
            <span class="avatar" aria-hidden="true">{{ person.name[0] }}</span>
            <p>{{ person.name }}<br />{{ person.role }}</p>
          </li>
        </ul>
      </LoadingRegion>
    </div>
    <!-- Always the same button, so it keeps the focus while a page loads. -->
    <button
      v-if="loading || last.failed || last.more"
      ref="button"
      type="button"
      :aria-disabled="loading"
      @click="showMore"
    >
      {{ last.failed ? 'Try again' : 'Show more' }}
    </button>
  </section>
</template>
