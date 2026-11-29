<script setup lang="ts">
import { Link } from '@keyringjs/ui-vue/adapter';
import {
    Breadcrumb,
    BreadcrumbItem,
    BreadcrumbLink,
    BreadcrumbList,
    BreadcrumbPage,
    BreadcrumbSeparator,
} from '@keyringjs/ui-vue/breadcrumb';
import type { BreadcrumbItem as BreadcrumbItemType } from '@keyringjs/ui-vue/types';

defineProps<{ breadcrumbs: BreadcrumbItemType[] }>();
</script>

<template>
    <Breadcrumb v-if="breadcrumbs.length > 0">
        <BreadcrumbList>
            <template v-for="(item, index) in breadcrumbs" :key="index">
                <BreadcrumbItem>
                    <BreadcrumbPage v-if="index === breadcrumbs.length - 1">
                        {{ item.title }}
                    </BreadcrumbPage>
                    <BreadcrumbLink v-else as-child>
                        <Link :href="item.href">{{ item.title }}</Link>
                    </BreadcrumbLink>
                </BreadcrumbItem>
                <BreadcrumbSeparator v-if="index !== breadcrumbs.length - 1" />
            </template>
        </BreadcrumbList>
    </Breadcrumb>
</template>
