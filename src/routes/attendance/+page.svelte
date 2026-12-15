<script lang="ts">
    import ArrowRight from "$lib/components/icons/arrow-right.svelte";
    import ArrowLeft from "$lib/components/icons/arrow-left.svelte";
    import Plus from "$lib/components/icons/plus.svelte";
    import { Spinner } from "$lib/components/ui/spinner/index.js";
    import * as Select from "$lib/components/ui/select/index.js";
    import { Textarea } from "$lib/components/ui/textarea/index.js";
    import QrScanner from "qr-scanner";
    import { enhance } from "$app/forms";
    import type { PageProps } from "./$types";
    import { todaysDay } from "$lib/time";

    type SheetRow = Array<string | undefined>;

    let { data, form }: PageProps = $props();
    let videoElem: HTMLVideoElement;
    // Start on today's conference day in Singapore, so nobody ticks the wrong day by default.
    let day = $state(todaysDay());
    let QRdata = $state("");
    let QRres = $state<SheetRow>([]);
    let cameras = $state<QrScanner.Camera[]>([]);
    let camToUse = $state("");
    let camName = $state("Default");
    let scanner: QrScanner | null = null;
    let scanned = $state(false);
    let marking = $state(false);
    let commenting = $state(false);
    let comment = $state("");
    let cameraError = $state("");
    let scannerRun = $state(0);

    $effect(() => {
        if (scannerRun < 0) {
            return;
        }

        if (videoElem) {
            cameraError = "";
            scanner = new QrScanner(
                videoElem,
                (result) => {
                    if (!scanned) {
                        let entry: SheetRow | undefined;
                        QRres = [];
                        QRdata = result.data;
                        comment = "";
                        entry = data.ids
                            .slice(1)
                            .find((entry) => entry[0] === QRdata);
                        if (entry) {
                            QRres = data.ids.find((entry) => {
                                return entry && entry[0] === QRdata;
                            }) ?? [];
                        }
                        if (QRres && QRres[3] != null) {
                            comment = QRres[3];
                        }
                        scanned = true;
                    }
                },
                {
                    highlightScanRegion: true,
                    preferredCamera: "environment",
                    calculateScanRegion: (video) => {
                        const size = 400;
                        return {
                            x: Math.round((video.videoWidth - size) / 2),
                            y: Math.round((video.videoHeight - size) / 2),
                            width: size,
                            height: size,
                            downScaledWidth: size,
                            downScaledHeight: size,
                        };
                    },
                },
            );

            scanner
                .start()
                .then(async () => {
                    cameras = await QrScanner.listCameras();
                    // commented out as usually [0] is front facing cam
                    // camToUse = cameras[0].id;
                })
                .catch((e) => {
                    console.error(e);
                    cameraError =
                        "Camera unavailable. Check browser permissions and try again.";
                });

            return () => {
                scanner?.stop();
                scanner?.destroy();
            };
        }
    });

    async function changeCam(id: string) {
        await scanner?.setCamera(id);
        const cam = cameras.find((c) => c.id === id);
        camName = cam?.label || cam?.id || "Unknown camera";
    }

    $effect(() => {
        if (camToUse) {
            changeCam(camToUse);
        }
    });

    function retryCamera() {
        cameraError = "";
        scanned = false;
        scannerRun += 1;
    }
</script>

<div class="flex-1 min-h-0 flex flex-col">
	<div class="grid grid-cols-2 bg-blue-50 text-black shrink-0">
		<Select.Root bind:value={day} type="single">
			<Select.Trigger class="selector">Day {day}</Select.Trigger>
			<Select.Content>
				<Select.Item value="1">Day 1</Select.Item>
				<Select.Item value="2">Day 2</Select.Item>
				<Select.Item value="3">Day 3</Select.Item>
				<Select.Item value="4">Day 4</Select.Item>
				<Select.Item value="5">Day 5</Select.Item>
			</Select.Content>
		</Select.Root>
		<Select.Root bind:value={camToUse} type="single">
			<Select.Trigger class="selector">{camName}</Select.Trigger>
			<Select.Content>
				{#each cameras as camera (camera.id)}
					<Select.Item value={camera.id}>{camera.label}</Select.Item>
				{/each}
			</Select.Content>
		</Select.Root>
	</div>

	<div class="flex-1 min-h-0 relative overflow-hidden">
		<video bind:this={videoElem} class="absolute inset-0 w-full h-full object-cover" muted playsinline>
			<track kind="captions" />
		</video>
	</div>

	{#if scanned}
		{#if commenting}
			<div class="absolute bottom-5 w-full px-5">
				<div class="bg-blue-100 p-3 rounded-md flex flex-col gap-1">
					<button
						type="button"
						onclick={() => (commenting = false)}
						class="flex items-center gap-2 text-blue-950"
					>
						<ArrowLeft size="20" />
						Back
					</button>
					<h2 class="text-xl font-semibold text-blue-900">Comment</h2>
					<form
						method="POST"
						action="?/comment"
						use:enhance={() => {
							marking = true;
							return async ({ update }) => {
								await update({ reset: false });
								marking = false;
								commenting = false;
								if (!form?.errorMsg) {
									scanned = false;
								}
							};
						}}
					>
						<Textarea name="comment" class="bg-blue-50 outline" bind:value={comment} />
						<input name="id" type="hidden" value={QRdata} />
						{#if marking}
							<button
								type="submit"
								class="bg-blue-950 text-blue-50 p-2 flex justify-center items-center gap-3 mt-2 rounded-md font-medium"
							>
								Submitting...
								<Spinner />
							</button>
						{:else}
							<button
								type="submit"
								class="bg-blue-950 text-blue-50 p-2 flex justify-center items-center gap-3 mt-2 rounded-md font-medium"
							>
								Submit
								<ArrowRight size="20" />
							</button>
						{/if}
					</form>
				</div>
			</div>
		{:else if QRres && QRres.length > 0}
			<div class="absolute bottom-5 w-full px-5">
				<div class=" bg-blue-100 p-3 rounded-md {form?.errorMsg ? 'bg-red-100' : 'bg-blue-100'}">
					<h2 class="text-xl font-semibold {form?.errorMsg ? 'text-red-900' : 'text-blue-900'}">
						{form?.errorMsg ? 'Error, please screenshot' : 'Confirm Details'}
					</h2>
					<form
						method="POST"
						action="?/markPresent"
						use:enhance={() => {
							marking = true;
							return async ({ update }) => {
								await update({ reset: false });
								marking = false;
								if (!form?.errorMsg) {
									scanned = false;
								}
							};
						}}
					>
						<p>
							Name: {QRres[1]}
							<br />
							Email: {QRres[2]}
							<br />
							{#if form?.errorMsg}
								Error: {form?.errorMsg}
							{/if}
						</p>
						<input name="id" type="text" class="hidden" bind:value={QRdata} />
						<input name="day" type="number" class="hidden" bind:value={day} />
						<div class="flex gap-3">
							{#if marking}
								<button
									type="submit"
									class="bg-blue-950 text-blue-50 p-2 flex justify-center items-center gap-3 mt-2 rounded-md font-medium"
								>
									Marking...
									<Spinner />
								</button>
							{:else if form?.errorMsg}
								<button
									type="button"
									onclick={() => ((QRdata = ''), (scanned = false), (form.errorMsg = ''))}
									class="bg-red-950 text-red-50 p-2 flex justify-center items-center gap-3 mt-2 rounded-md font-medium"
								>
									I have screenshotted
									<ArrowRight size="20" />
								</button>
							{:else}
								<button
									type="button"
									onclick={() => (commenting = true)}
									class="bg-blue-50 text-blue-950 p-2 flex justify-center items-center gap-3 mt-2 rounded-md font-medium outline"
								>
									Add Comment
									<Plus size="20" />
								</button>
								<button
									type="submit"
									class="bg-blue-950 text-blue-50 p-2 flex justify-center items-center gap-3 mt-2 rounded-md font-medium"
								>
									Mark Present
									<ArrowRight size="20" />
								</button>
							{/if}
						</div>
					</form>
				</div>
			</div>
		{:else}
			<div class="absolute bottom-5 w-full px-5">
				<div class="bg-red-100 p-3 rounded-md">
					<h2 class="text-xl font-semibold text-red-900">Invalid QR Code</h2>
					<p>Scanning has been paused</p>
					<button
						type="button"
						onclick={() => ((QRdata = ''), (scanned = false))}
						class="bg-red-950 text-red-50 p-2 flex justify-center items-center gap-3 mt-2 rounded-md font-medium"
					>
						Start Scanning
						<ArrowRight size="20" />
					</button>
				</div>
			</div>
		{/if}
	{:else if cameraError}
		<div class="absolute bottom-5 w-full px-5">
			<div class="bg-red-100 p-3 rounded-md">
				<h2 class="text-xl font-semibold text-red-900">Camera Error</h2>
				<p>{cameraError}</p>
				<button
					type="button"
					onclick={retryCamera}
					class="bg-red-950 text-red-50 p-2 flex justify-center items-center gap-3 mt-2 rounded-md font-medium"
				>
					Try Again
					<ArrowRight size="20" />
				</button>
			</div>
		</div>
	{/if}
</div>
