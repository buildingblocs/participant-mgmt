<script lang="ts">
    import { SignIn } from "@auth/sveltekit/components";
    import { enhance } from "$app/forms";
    import Button from "$lib/components/button.svelte";
    import Enter from "$lib/components/icons/enter.svelte";
    import { Input } from "$lib/components/ui/input/index.js";
    import type { PageProps } from "./$types";

    let { form }: PageProps = $props();

    let code = $state("");
    let submitting = $state(false);
    let formElem: HTMLFormElement;

    // Submit automatically once all 6 digits are in.
    $effect(() => {
        if (code.length === 6 && !submitting) {
            formElem.requestSubmit();
        }
    });

    const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "clear", "0", "back"];

    function press(key: string) {
        if (key === "clear") code = "";
        else if (key === "back") code = code.slice(0, -1);
        else if (code.length < 6) code += key;
    }

    // Keep only digits, whether typed, pasted or autofilled.
    function sanitise() {
        code = code.replace(/\D/g, "").slice(0, 6);
    }
</script>

<div class="flex flex-col gap-4 m-5">
    <SignIn provider="microsoft-entra-id" signInPage="login?/microsoft" className="w-full">
        <div slot="submitButton" class="w-full cursor-pointer">
            <Button text="Microsoft">
                <Enter />
            </Button>
        </div>
    </SignIn>

    <div class="flex items-center gap-3 text-sm text-blue-950/70">
        <div class="h-px flex-1 bg-blue-100"></div>
        or use a passcode
        <div class="h-px flex-1 bg-blue-100"></div>
    </div>

    <form
        bind:this={formElem}
        method="POST"
        action="?/passcode"
        use:enhance={() => {
            submitting = true;
            return async ({ result, update }) => {
                submitting = false;
                if (result.type === "failure") code = "";
                await update({ reset: false });
            };
        }}
        class="flex flex-col gap-3"
    >
        <label for="code" class="text-sm text-blue-950">6-digit passcode</label>
        <Input
            id="code"
            name="code"
            bind:value={code}
            oninput={sanitise}
            inputmode="numeric"
            autocomplete="one-time-code"
            pattern={"[0-9]{6}"}
            title="Enter the 6-digit code"
            maxlength={6}
            required
            class="text-center text-lg tracking-[0.5em]"
        />
        {#if form?.errorMsg}
            <p class="text-sm text-red-700">{form.errorMsg}</p>
        {/if}
        <div class="grid grid-cols-3 gap-2">
            {#each keys as key (key)}
                <button
                    type="button"
                    onclick={() => press(key)}
                    class="h-12 cursor-pointer rounded-md text-xl text-blue-950 select-none active:bg-blue-200 {key ===
                        'clear' || key === 'back'
                        ? 'bg-white border border-blue-100 text-sm'
                        : 'bg-blue-50'}"
                    aria-label={key === "back" ? "Delete last digit" : key === "clear" ? "Clear" : key}
                >
                    {key === "back" ? "⌫" : key === "clear" ? "Clear" : key}
                </button>
            {/each}
        </div>
        <button
            type="submit"
            class="w-full cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
            disabled={code.length !== 6 || submitting}
        >
            <Button text="Enter">
                <Enter />
            </Button>
        </button>
    </form>
</div>
