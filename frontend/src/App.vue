<script setup lang="ts">
import { RouterLink, RouterView } from 'vue-router'
</script>

<template>
  <nav class="mx-auto flex max-w-5xl gap-4 p-4 pb-0 text-sm sm:px-6">
    <RouterLink to="/" class="text-muted-foreground hover:text-foreground">Гость</RouterLink>
    <RouterLink to="/owner" class="text-muted-foreground hover:text-foreground"
      >Владелец</RouterLink
    >
  </nav>
  <RouterView />
</template>
