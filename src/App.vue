<template>
  <router-view />
  <HttpSecureHint />
  <Toast position="bottom-right" />
</template>

<script setup lang="ts">
import Toast from 'primevue/toast'
import HttpSecureHint from '@/components/layout/HttpSecureHint.vue'
</script>
