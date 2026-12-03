<script setup lang="ts">
import type { NavigationMenuItem } from "@nuxt/ui";
import { githubOrganisationUrl, tools } from "~/data/tools";

const documentationUrl = useRuntimeConfig().public.documentationBaseUrl;

const items = tools.map((tool) => ({
  label: tool.title,
  icon: tool.icon,
  to: tool.path ?? { path: "/", hash: `#${tool.id}` },
  exactHash: true,
  badge: tool.status && { label: tool.status, variant: "subtle", size: "xs" },
})) satisfies NavigationMenuItem[];
</script>

<template>
  <div class="relative isolate">
    <a
      href="#main-content"
      class="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-100 focus:rounded-md focus:bg-default focus:p-3 focus:text-highlighted"
    >
      Skip to main content
    </a>
    <UHeader title="Dice Roller Tools">
      <template #title>
        <SiteLogo />
      </template>

      <UNavigationMenu as="nav" aria-label="Main navigation" :items="items" />

      <template #right>
        <UButton
          :to="documentationUrl"
          target="_blank"
          label="Documentation"
          color="neutral"
          variant="ghost"
          class="hidden lg:inline-flex"
        />
        <UButton
          :to="githubOrganisationUrl"
          target="_blank"
          color="neutral"
          variant="ghost"
          icon="i-lucide-github"
          aria-label="Dice Roller on GitHub"
        />
        <UColorModeButton />
      </template>

      <template #body>
        <UNavigationMenu
          as="nav"
          aria-label="Mobile navigation"
          :items="items"
          orientation="vertical"
          class="-mx-2.5"
        />
        <UButton
          :to="documentationUrl"
          target="_blank"
          label="Documentation"
          trailing-icon="i-heroicons-arrow-up-right"
          color="neutral"
          variant="ghost"
          class="mt-2"
        />
      </template>
    </UHeader>

    <UMain id="main-content" tabindex="-1" class="scroll-mt-20">
      <slot />
    </UMain>

    <UFooter class="border-t border-default">
      <template #left>
        <NuxtLink to="/" aria-label="Dice Roller Tools home">
          <SiteLogo />
        </NuxtLink>
      </template>
      <template #right>
        <UButton
          :to="documentationUrl"
          target="_blank"
          color="neutral"
          variant="link"
          label="Documentation"
          trailing-icon="i-heroicons-arrow-up-right"
        />
        <UButton
          :to="githubOrganisationUrl"
          target="_blank"
          color="neutral"
          variant="ghost"
          icon="i-lucide-github"
          aria-label="Dice Roller on GitHub"
        />
        <UButton
          to="https://discord.gg/2Fu7Bt63N"
          target="_blank"
          color="neutral"
          variant="ghost"
          square
          aria-label="Join Dice Roller on Discord"
        >
          <svg
            aria-hidden="true"
            focusable="false"
            viewBox="0 0 24 24"
            fill="currentColor"
            class="size-5 shrink-0"
          >
            <path
              d="M20.317 4.3698a19.7913 19.7913 0 00-4.8851-1.5152.0741.0741 0 00-.0785.0371c-.211.3753-.4447.8648-.6083 1.2495-1.8447-.2762-3.68-.2762-5.4868 0-.1636-.3933-.4058-.8742-.6177-1.2495a.077.077 0 00-.0785-.037 19.7363 19.7363 0 00-4.8852 1.515.0699.0699 0 00-.0321.0277C.5334 9.0458-.319 13.5799.0992 18.0578a.0824.0824 0 00.0312.0561c2.0528 1.5076 4.0413 2.4228 5.9929 3.0294a.0777.0777 0 00.0842-.0276c.4616-.6304.8731-1.2952 1.226-1.9942a.076.076 0 00-.0416-.1057c-.6528-.2476-1.2743-.5495-1.8722-.8923a.077.077 0 01-.0076-.1277c.1258-.0943.2517-.1923.3718-.2914a.0743.0743 0 01.0776-.0105c3.9278 1.7933 8.18 1.7933 12.0614 0a.0739.0739 0 01.0785.0095c.1202.099.246.1981.3728.2924a.077.077 0 01-.0066.1276 12.2986 12.2986 0 01-1.873.8914.0766.0766 0 00-.0407.1067c.3604.698.7719 1.3628 1.225 1.9932a.076.076 0 00.0842.0286c1.961-.6067 3.9495-1.5219 6.0023-3.0294a.077.077 0 00.0313-.0552c.5004-5.177-.8382-9.6739-3.5485-13.6604a.061.061 0 00-.0312-.0286zM8.02 15.3312c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9555-2.4189 2.157-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.9555 2.4189-2.1569 2.4189zm7.9748 0c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9554-2.4189 2.1569-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.946 2.4189-2.1568 2.4189Z"
            />
          </svg>
        </UButton>
      </template>
    </UFooter>
  </div>
</template>
