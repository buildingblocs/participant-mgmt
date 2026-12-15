<script lang="ts">
    import { resolve } from "$app/paths";
    import { page } from "$app/state";
    import { onMount } from "svelte";
    import Search from "@lucide/svelte/icons/search";
    import Download from "@lucide/svelte/icons/download";
    import SlidersHorizontal from "@lucide/svelte/icons/sliders-horizontal";
    import { Input } from "$lib/components/ui/input/index.js";
    import type { PageProps } from "./$types";

    let { data }: PageProps = $props();

    const labels: Record<string, string> = {
        mark_present: "Marked present",
        comment: "Comment",
    };

    // Minutes east of UTC, so date filters use the viewer's own days.
    let tz = $state(0);
    onMount(() => {
        tz = -new Date().getTimezoneOffset();
    });

    let form: HTMLFormElement;
    const submit = () => form.requestSubmit();

    function when(iso: string) {
        return new Date(iso).toLocaleString();
    }

    /** Download the current filters as CSV, with times in the viewer's zone. */
    function exportCsv() {
        const params = Object.fromEntries(page.url.searchParams);
        delete params.page;
        const qs = new URLSearchParams({ ...params, tz: String(tz) });
        window.location.assign(`${resolve("/audit-logs/export")}?${qs}`);
    }

    /** Filters set in the panel (the search box is always visible, so it's not counted). */
    const activeCount = $derived(
        [data.filters.actor, data.filters.action, data.filters.status, data.filters.from, data.filters.to].filter(Boolean)
            .length,
    );

    const control =
        "h-9 w-full min-w-0 rounded-md border border-input bg-background px-3 text-sm text-blue-950 shadow-xs";
    const pager = "w-auto cursor-pointer rounded-md px-2 py-1 hover:bg-blue-50";
    const label = "flex flex-col gap-1 text-xs font-medium text-blue-950/70";
</script>

<div class="flex flex-col gap-3 m-5">
    <form
        id="filters"
        bind:this={form}
        method="GET"
        data-sveltekit-keepfocus
        class="flex flex-col gap-2"
    >
        <input type="hidden" name="tz" value={tz} />
        <!-- Lets Enter in the search box submit; the global button style would make it full width. -->
        <button type="submit" class="sr-only" tabindex="-1">Search</button>

        <div class="relative">
            <Search
                class="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-blue-950/50"
            />
            <Input
                type="search"
                name="q"
                value={data.filters.q}
                placeholder="Search organiser, participant, cell or value"
                enterkeyhint="search"
                class="pl-9"
            />
        </div>

        <details open={activeCount > 0} class="group">
            <summary
                class="flex cursor-pointer list-none items-center justify-between gap-2 text-sm text-blue-950 [&::-webkit-details-marker]:hidden"
            >
                <span class="flex items-center gap-2 rounded-md px-1 py-1 hover:bg-blue-50">
                    <SlidersHorizontal class="size-4" />
                    Filters
                    {#if activeCount > 0}
                        <span
                            class="rounded-full bg-blue-950 px-1.5 text-xs leading-5 text-white"
                            >{activeCount}</span
                        >
                    {/if}
                </span>
                {#if data.filtered}
                    <a
                        href={resolve("/audit-logs")}
                        class="text-sm text-blue-700 underline"
                    >
                        Clear all
                    </a>
                {/if}
            </summary>

            <div
                class="mt-2 grid grid-cols-2 gap-3 rounded-md border border-blue-100 bg-blue-50/50 p-3"
            >
                <label class="{label} col-span-2">
                    Organiser
                    <select name="actor" value={data.filters.actor} onchange={submit} class={control}>
                        <option value="">Anyone</option>
                        {#each data.actors as a (a.value)}
                            <option value={a.value}>{a.label}</option>
                        {/each}
                    </select>
                </label>
                <label class={label}>
                    Action
                    <select name="action" value={data.filters.action} onchange={submit} class={control}>
                        <option value="">Any</option>
                        {#each Object.entries(labels) as [value, text] (value)}
                            <option {value}>{text}</option>
                        {/each}
                    </select>
                </label>
                <label class={label}>
                    Result
                    <select name="status" value={data.filters.status} onchange={submit} class={control}>
                        <option value="">Any</option>
                        <option value="success">Succeeded</option>
                        <option value="failed">Failed</option>
                    </select>
                </label>
                <label class={label}>
                    From
                    <input
                        type="date"
                        name="from"
                        value={data.filters.from}
                        max={data.filters.to || undefined}
                        onchange={submit}
                        class="{control} px-2"
                    />
                </label>
                <label class={label}>
                    To
                    <input
                        type="date"
                        name="to"
                        value={data.filters.to}
                        min={data.filters.from || undefined}
                        onchange={submit}
                        class="{control} px-2"
                    />
                </label>
            </div>
        </details>
    </form>

    {#if data.error}
        <p class="text-red-700">{data.error}</p>
    {:else if data.rows.length === 0}
        <p class="text-blue-950">
            {data.filtered ? "No changes match these filters." : "No changes have been logged yet."}
        </p>
    {:else}
        <div class="flex items-center justify-between gap-2">
            <p class="text-sm text-blue-950/70">
                {data.total}
                {data.total === 1 ? "change" : "changes"}{data.filtered ? " match" : ""}, newest first
            </p>
            <button
                type="button"
                onclick={exportCsv}
                class="w-auto cursor-pointer flex shrink-0 items-center gap-1.5 rounded-md border border-blue-200 px-2.5 py-1 text-sm text-blue-950 hover:bg-blue-50"
            >
                <Download class="size-4" />
                Export CSV
            </button>
        </div>
        {#each data.rows as row (row.id)}
            <div
                class="rounded-md border p-3 text-sm text-blue-950 {row.status ===
                'failed'
                    ? 'border-red-300 bg-red-50'
                    : 'border-blue-100 bg-blue-50'}"
            >
                <div class="flex justify-between gap-2">
                    <span class="font-semibold">
                        {labels[row.action] ?? row.action}
                        {#if row.status === "failed"}(failed){/if}
                    </span>
                    <span class="text-xs text-blue-950/70">{when(row.created_at)}</span>
                </div>
                <div>
                    By {row.actor_name ?? row.actor_email ?? "unknown"}
                    Â· Participant {row.participant_id ?? "â€”"} Â· Cell {row.cell}
                </div>
                <div class="break-words">
                    <span class="text-blue-950/70">{row.old_value ?? "(empty)"}</span>
                    â†’
                    <span>{row.new_value ?? "(empty)"}</span>
                </div>
                {#if row.error}
                    <div class="mt-1 text-xs text-red-700 break-words">{row.error}</div>
                {/if}
            </div>
        {/each}

        <!-- Submitting the filter form keeps every filter; the button adds the page. -->
        <div class="flex items-center justify-between text-sm text-blue-950">
            {#if data.page > 1}
                <button form="filters" name="page" value={data.page - 1} class={pager}>
                    â† Newer
                </button>
            {:else}<span></span>{/if}
            <span>Page {data.page} of {data.pages}</span>
            {#if data.page < data.pages}
                <button form="filters" name="page" value={data.page + 1} class={pager}>
                    Older â†’
                </button>
            {:else}<span></span>{/if}
        </div>
    {/if}
</div>
