<script lang="ts">
    import { SignIn } from "@auth/sveltekit/components";
    import { enhance } from "$app/forms";
    import Button from "$lib/components/button.svelte";
    import Enter from "$lib/components/icons/enter.svelte";
    import { Input } from "$lib/components/ui/input/index.js";
    import type { PageProps } from "./$types";

    let { form }: PageProps = $props();
</script>

<div class="flex flex-col gap-5 m-5">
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

    <form method="POST" action="?/passcode" use:enhance class="flex flex-col gap-3">
        <label for="code" class="text-sm text-blue-950">6-digit passcode</label>
        <Input
            id="code"
            name="code"
            inputmode="numeric"
            autocomplete="one-time-code"
            pattern="\d{6}"
            maxlength={6}
            required
            class="text-center text-lg tracking-[0.5em]"
        />
        {#if form?.errorMsg}
            <p class="text-sm text-red-700">{form.errorMsg}</p>
        {/if}
        <button type="submit" class="w-full cursor-pointer">
            <Button text="Enter">
                <Enter />
            </Button>
        </button>
    </form>
</div>
