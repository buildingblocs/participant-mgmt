<script lang="ts">
    import { resolve } from "$app/paths";
    import { page } from "$app/state";
    import { onMount } from "svelte";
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

    /** Current filters (without the page number), to carry over to page links. */
    const filterQuery = $derived.by(() => {
        const params = Object.fromEntries(page.url.searchParams);
        delete params.page;
        const qs = new URLSearchParams(params).toString();
        return qs ? `&${qs}` : "";
    });

    const field =
        "rounded-md border border-blue-200 bg-white px-2 py-1.5 text-sm text-blue-950 min-w-0";
</script>

<div class="flex flex-col gap-3 m-5">
    <form
        bind:this={form}
        method="GET"
        data-sveltekit-keepfocus
        data-sveltekit-noscroll
        class="flex flex-col gap-2 rounded-md border border-blue-100 bg-blue-50/50 p-3"
    >
        <input type="hidden" name="tz" value={tz} />
        <div class="flex gap-2">
            <input
                type="search"
                name="q"
                value={data.filters.q}
                placeholder="Search organiser, participant, cell or value"
                class="{field} flex-1"
            />
            <button
                type="submit"
                class="rounded-md bg-blue-950 px-3 py-1.5 text-sm text-white"
            >
                Search
            </button>
        </div>
        <div class="grid grid-cols-2 gap-2 sm:grid-cols-3">
            <select name="actor" value={data.filters.actor} onchange={submit} class={field}>
                <option value="">All organisers</option>
                {#each data.actors as a (a.value)}
                    <option value={a.value}>{a.label}</option>
                {/each}
            </select>
            <select name="action" value={data.filters.action} onchange={submit} class={field}>
                <option value="">All actions</option>
                {#each Object.entries(labels) as [value, label] (value)}
                    <option {value}>{label}</option>
                {/each}
            </select>
            <select name="status" value={data.filters.status} onchange={submit} class={field}>
                <option value="">Any result</option>
                <option value="success">Succeeded</option>
                <option value="failed">Failed</option>
            </select>
            <label class="flex flex-col text-xs text-blue-950/70">
                From
                <input type="date" name="from" value={data.filters.from} max={data.filters.to || undefined} onchange={submit} class={field} />
            </label>
            <label class="flex flex-col text-xs text-blue-950/70">
                To
                <input type="date" name="to" value={data.filters.to} min={data.filters.from || undefined} onchange={submit} class={field} />
            </label>
        </div>
        {#if data.filtered}
            <a href={resolve("/audit-logs")} class="self-start text-sm text-blue-700 underline">
                Clear filters
            </a>
        {/if}
    </form>

    {#if data.error}
        <p class="text-red-700">{data.error}</p>
    {:else if data.rows.length === 0}
        <p class="text-blue-950">
            {data.filtered ? "No changes match these filters." : "No changes have been logged yet."}
        </p>
    {:else}
        <p class="text-sm text-blue-950/70">
            {data.total}
            {data.total === 1 ? "change" : "changes"}{data.filtered ? " match" : ""}, newest first
        </p>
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
                    · Participant {row.participant_id ?? "—"} · Cell {row.cell}
                </div>
                <div class="break-words">
                    <span class="text-blue-950/70">{row.old_value ?? "(empty)"}</span>
                    →
                    <span>{row.new_value ?? "(empty)"}</span>
                </div>
                {#if row.error}
                    <div class="mt-1 text-xs text-red-700 break-words">{row.error}</div>
                {/if}
            </div>
        {/each}

        <div class="flex justify-between items-center text-sm text-blue-950">
            {#if data.page > 1}
                <a href={`${resolve("/audit-logs")}?page=${data.page - 1}${filterQuery}`}>← Newer</a>
            {:else}<span></span>{/if}
            <span>Page {data.page} of {data.pages}</span>
            {#if data.page < data.pages}
                <a href={`${resolve("/audit-logs")}?page=${data.page + 1}${filterQuery}`}>Older →</a>
            {:else}<span></span>{/if}
        </div>
    {/if}
</div>
