<script lang="ts">
    import { enhance } from "$app/forms";
    import Button from "$lib/components/button.svelte";
    import Plus from "$lib/components/icons/plus.svelte";
    import { Input } from "$lib/components/ui/input/index.js";
    import type { PageProps } from "./$types";
    import { formatSingaporeTime } from "$lib/time";

    let { data, form }: PageProps = $props();

    function when(iso: string) {
        return formatSingaporeTime(iso);
    }
</script>

<div class="flex flex-col gap-5 m-5 text-blue-950">
    <form method="POST" action="?/create" use:enhance class="flex flex-col gap-3">
        <label for="name" class="text-sm">Organiser's name</label>
        <Input id="name" name="name" maxlength={255} required autocomplete="off" />
        <button type="submit" class="w-full cursor-pointer">
            <Button text="Create passcode">
                <Plus />
            </Button>
        </button>
    </form>

    {#if form?.errorMsg}
        <p class="text-sm text-red-700">{form.errorMsg}</p>
    {/if}

    {#if form?.created}
        <div class="rounded-md border border-green-300 bg-green-50 p-3 text-sm">
            <p>Passcode for <span class="font-semibold">{form.created.name}</span>:</p>
            <p class="my-2 text-center text-3xl font-bold tracking-[0.3em]">{form.created.code}</p>
            <p class="text-xs text-blue-950/70">
                Note it down now: it is stored only as a hash and can't be shown again.
            </p>
        </div>
    {/if}

    {#if data.error}
        <p class="text-red-700">{data.error}</p>
    {:else if data.passcodes.length === 0}
        <p>No passcodes yet.</p>
    {:else}
        <div class="flex flex-col gap-3">
            {#each data.passcodes as pc (pc.id)}
                <div
                    class="flex items-center justify-between gap-3 rounded-md border border-blue-100 bg-blue-50 p-3 text-sm"
                >
                    <div class="min-w-0">
                        <div class="font-semibold break-words">{pc.name}</div>
                        <div class="text-xs text-blue-950/70">
                            Created {when(pc.created_at)}{#if pc.created_by}
                                by {pc.created_by}{/if}
                        </div>
                        <div class="text-xs text-blue-950/70">
                            {pc.last_used_at ? `Last used ${when(pc.last_used_at)}` : "Never used"}
                        </div>
                    </div>
                    <form
                        method="POST"
                        action="?/delete"
                        use:enhance={({ cancel }) => {
                            if (!confirm(`Delete the passcode for ${pc.name}? They will be logged out.`)) cancel();
                        }}
                    >
                        <input type="hidden" name="id" value={pc.id} />
                        <button
                            type="submit"
                            class="cursor-pointer rounded-md px-2 py-1 text-red-700 hover:bg-red-100"
                        >
                            Delete
                        </button>
                    </form>
                </div>
            {/each}
        </div>
    {/if}
</div>
