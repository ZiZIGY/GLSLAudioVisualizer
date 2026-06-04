<template>
  <NCSVisualizer />
</template>

<script setup lang="ts">
  import NCSVisualizer from './components/NCSVisualizer.vue';
</script>

<style>
  *,
  *::before,
  *::after {
    box-sizing: border-box;
    margin: 0;
    padding: 0;
  }
  html,
  body {
    width: 100%;
    height: 100%;
    overflow: hidden;
  }
  #app {
    width: 100%;
    height: 100%;
  }
</style>
