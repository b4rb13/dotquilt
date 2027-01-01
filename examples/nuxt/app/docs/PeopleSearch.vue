<script setup lang="ts">
import { LoadingRegion, SkeletonCircle, SkeletonText } from '@dotquilt/vue';
import { onMounted, onUnmounted, ref } from 'vue';

interface Person {
  id: string;
  name: string;
  role: string;
}

async function fetchPeople(text: string, signal: AbortSignal) {
  const response = await fetch(`/api/people?q=${encodeURIComponent(text)}`, {
    signal,
  });
  if (!response.ok) throw new Error(`Request failed: ${response.status}`);
  return (await response.json()) as Person[];
}

const text = ref('');
const answer = ref<{ text: string; people: Person[] }>();
const status = ref<'loading' | 'done' | 'failed'>('loading');
let latest: AbortController | undefined;

function search() {
  // Only the latest search may update the list.
  latest?.abort();
  const request = new AbortController();
  latest = request;
  const searched = text.value;
  status.value = 'loading';
  fetchPeople(searched, request.signal).then(
    (people) => {
      if (request.signal.aborted) return;
      answer.value = { text: searched, people };
      status.value = 'done';
    },
    () => {
      if (request.signal.aborted) return;
      // The last results don't answer this search.
      answer.value = undefined;
      status.value = 'failed';
    },
  );
}

onMounted(search);
onUnmounted(() => latest?.abort());
</script>

<template>
  <section>
    <label>
      Search people
      <input v-model="text" type="search" @input="search" />
    </label>
    <p class="found" role="status">{{ answer && `${answer.people.length} found` }}</p>
    <!-- With results on screen a new search keeps them there. -->
    <LoadingRegion
      aria-label="People"
      :state="
        status !== 'loading' ? 'ready' : answer ? 'refreshing' : 'pending'
      "
      :timing="status === 'failed' ? { duration: 0 } : undefined"
    >
      <template #placeholder>
        <ul class="people">
          <li v-for="row in 4" :key="row" class="person">
            <SkeletonCircle style="width: 40px" />
            <SkeletonText :lines="2" />
          </li>
        </ul>
      </template>
      <p v-if="status === 'failed'" role="alert">
        We couldn’t search right now.
        <button type="button" @click="search">Try again</button>
      </p>
      <p v-else-if="answer?.people.length === 0">
        No one matches “{{ answer.text }}”.
      </p>
      <ul v-else class="people">
        <li v-for="person in answer?.people" :key="person.id" class="person">
          <span class="avatar" aria-hidden="true">{{ person.name[0] }}</span>
          <p>{{ person.name }}<br />{{ person.role }}</p>
        </li>
      </ul>
    </LoadingRegion>
  </section>
</template>
