<script lang="ts">
    import { resolve } from "$app/paths";
    import type { PageProps } from "./$types";

    let { data }: PageProps = $props();

    const labels: Record<string, string> = {
        mark_present: "Marked present",
        comment: "Comment",
    };

    function when(iso: string) {
        return new Date(iso).toLocaleString();
    }
</script>

<div class="flex flex-col gap-3 m-5">
    {#if data.error}
        <p class="text-red-700">{data.error}</p>
    {:else if data.rows.length === 0}
        <p class="text-blue-950">No changes have been logged yet.</p>
    {:else}
        <p class="text-sm text-blue-950/70">{data.total} changes, newest first</p>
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
                <a href={`${resolve("/audit-logs")}?page=${data.page - 1}`}>← Newer</a>
            {:else}<span></span>{/if}
            <span>Page {data.page} of {data.pages}</span>
            {#if data.page < data.pages}
                <a href={`${resolve("/audit-logs")}?page=${data.page + 1}`}>Older →</a>
            {:else}<span></span>{/if}
        </div>
    {/if}
</div>
