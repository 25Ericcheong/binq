<script setup lang="ts">
import { computed, reactive, ref, watch } from "vue";
import {
  CATERING_EMAIL,
  EVENT_TYPES,
  FLAVOURS,
  MAX_TOPPINGS,
  PACKAGE_INCLUDES,
  PACKAGES,
  PAX_RANGES,
  TOPPINGS,
  WEB3FORMS_ACCESS_KEY,
  type PaxRange,
} from "@/components/catering-options";

const form = reactive({
  name: "",
  phone: "",
  email: "",
  company: "",
  eventType: "",
  eventDate: "",
  eventTime: "",
  venue: "",
  paxRange: "" as PaxRange | "",
  packageName: "",
  flavour: "",
  toppings: [] as string[],
  heardFrom: "",
  notes: "",
  // Hidden "honeypot" field — real people never see or fill it; spam bots do.
  botcheck: "",
});

// Only show the packages that match the chosen guest range.
const visiblePackages = computed(() => PACKAGES.filter((p) => p.pax === form.paxRange));
const needsPackage = computed(() => visiblePackages.value.length > 0);
watch(() => form.paxRange, () => (form.packageName = ""));

const formatRM = (n: number) => `RM${n.toLocaleString("en-MY")}`;

type Status = "idle" | "sending" | "sent" | "error";
const status = ref<Status>("idle");
const triedSubmit = ref(false);

// Events need some lead time, so don't allow booking a date in the past.
const today = new Date().toISOString().slice(0, 10);

const missing = computed(() => {
  const m: string[] = [];
  if (!form.name.trim()) m.push("name");
  if (!form.phone.trim()) m.push("phone number");
  if (!/\S+@\S+\.\S+/.test(form.email)) m.push("a valid email");
  if (!form.eventType) m.push("event type");
  if (!form.eventDate) m.push("event date");
  if (!form.venue.trim()) m.push("venue / location");
  if (!form.paxRange) m.push("number of guests");
  if (needsPackage.value && !form.packageName) m.push("a package");
  return m;
});

function toggleTopping(t: string) {
  const i = form.toppings.indexOf(t);
  if (i >= 0) form.toppings.splice(i, 1);
  else if (form.toppings.length < MAX_TOPPINGS) form.toppings.push(t);
}

function packageSummary() {
  const p = PACKAGES.find((x) => x.name === form.packageName);
  if (p) return `${p.name} (${formatRM(p.price)})`;
  return form.paxRange === "200+" ? "Custom quote (200+ guests)" : "-";
}

// Human-readable summary, used for both the email body and the mailto fallback.
function summary() {
  return [
    `Name: ${form.name}`,
    `Phone: ${form.phone}`,
    `Email: ${form.email}`,
    `Company / organisation: ${form.company || "-"}`,
    `Event type: ${form.eventType}`,
    `Event date: ${form.eventDate}`,
    `Serving time: ${form.eventTime || "-"}`,
    `Venue / location: ${form.venue}`,
    `Guests: ${PAX_RANGES.find((r) => r.id === form.paxRange)?.label ?? "-"}`,
    `Package: ${packageSummary()}`,
    `Flavour: ${form.flavour || "Not sure yet"}`,
    `Toppings: ${form.toppings.length ? form.toppings.join(", ") : "Not sure yet"}`,
    `How they heard of us: ${form.heardFrom || "-"}`,
    `Notes: ${form.notes || "-"}`,
  ].join("\n");
}

async function submit() {
  triedSubmit.value = true;
  if (missing.value.length) return;
  if (form.botcheck) return; // silently drop bots

  const subject = `Catering enquiry — ${form.eventType}, ${form.eventDate} (${form.name})`;

  // No access key configured yet → fall back to the customer's email app.
  if (!WEB3FORMS_ACCESS_KEY) {
    window.location.href =
      `mailto:${CATERING_EMAIL}?subject=${encodeURIComponent(subject)}` +
      `&body=${encodeURIComponent(summary())}`;
    status.value = "sent";
    return;
  }

  status.value = "sending";
  try {
    const res = await fetch("https://api.web3forms.com/submit", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        access_key: WEB3FORMS_ACCESS_KEY,
        subject,
        from_name: "Binq Website — Catering",
        replyto: form.email,
        name: form.name,
        email: form.email,
        message: summary(),
        botcheck: form.botcheck,
      }),
    });
    const data = await res.json();
    status.value = data.success ? "sent" : "error";
  } catch {
    status.value = "error";
  }
}

const inputClass =
  "w-full bg-creamwhitebq text-darkorangebq placeholder:text-darkorangebq/50 rounded-xl px-4 py-3 border-2 border-transparent focus:border-creamyellowbq focus:outline-none";
const labelClass = "block font-semibold mb-2";
</script>

<template>
  <div class="bg-darkorangebq rounded-3xl p-6 sm:p-10 body-font">
    <!-- Success state -->
    <div v-if="status === 'sent'" class="text-center py-16">
      <p class="header-font font-extrabold text-4xl sm:text-5xl pb-4">Thank you! 🍧</p>
      <p class="text-lg max-w-xl mx-auto">
        <template v-if="WEB3FORMS_ACCESS_KEY">
          We've received your catering enquiry and will get back to you within
          2 working days.
        </template>
        <template v-else>
          Your email app should have opened with your enquiry filled in —
          just hit send. If it didn't, email us at
          <a :href="`mailto:${CATERING_EMAIL}`" class="underline font-semibold">{{ CATERING_EMAIL }}</a>.
        </template>
      </p>
    </div>

    <form v-else novalidate @submit.prevent="submit" class="space-y-8">
      <!-- Honeypot (hidden from humans) -->
      <input v-model="form.botcheck" type="checkbox" class="hidden" tabindex="-1" autocomplete="off" />

      <!-- Section: About you -->
      <fieldset class="min-w-0">
        <legend class="header-font font-semibold text-2xl xl:text-3xl pb-4">1. About you</legend>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div>
            <label for="cf-name" :class="labelClass">Name *</label>
            <input id="cf-name" v-model="form.name" type="text" autocomplete="name" :class="inputClass" placeholder="Your full name" />
          </div>
          <div>
            <label for="cf-phone" :class="labelClass">Phone (WhatsApp) *</label>
            <input id="cf-phone" v-model="form.phone" type="tel" autocomplete="tel" :class="inputClass" placeholder="e.g. 012-345 6789" />
          </div>
          <div>
            <label for="cf-email" :class="labelClass">Email *</label>
            <input id="cf-email" v-model="form.email" type="email" autocomplete="email" :class="inputClass" placeholder="you@example.com" />
          </div>
          <div>
            <label for="cf-company" :class="labelClass">Company / organisation</label>
            <input id="cf-company" v-model="form.company" type="text" autocomplete="organization" :class="inputClass" placeholder="Optional" />
          </div>
        </div>
      </fieldset>

      <!-- Section: Event -->
      <fieldset class="min-w-0">
        <legend class="header-font font-semibold text-2xl xl:text-3xl pb-4">2. Your event</legend>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div>
            <label for="cf-type" :class="labelClass">Event type *</label>
            <select id="cf-type" v-model="form.eventType" :class="inputClass">
              <option value="" disabled>Select one</option>
              <option v-for="t in EVENT_TYPES" :key="t" :value="t">{{ t }}</option>
            </select>
          </div>
          <div>
            <label for="cf-date" :class="labelClass">Event date *</label>
            <input id="cf-date" v-model="form.eventDate" type="date" :min="today" :class="inputClass" />
          </div>
          <div>
            <label for="cf-time" :class="labelClass">Serving start time</label>
            <input id="cf-time" v-model="form.eventTime" type="time" :class="inputClass" />
          </div>
          <div class="sm:col-span-2">
            <label for="cf-venue" :class="labelClass">Venue / location *</label>
            <input id="cf-venue" v-model="form.venue" type="text" :class="inputClass" placeholder="Venue name and area, e.g. Glasshouse, Seputeh" />
          </div>
        </div>
      </fieldset>

      <!-- Section: Package -->
      <fieldset class="min-w-0">
        <legend class="header-font font-semibold text-2xl xl:text-3xl pb-4">3. Choose your package</legend>

        <p :class="labelClass">How many guests? *</p>
        <div class="flex flex-wrap gap-3 pb-6">
          <label
            v-for="r in PAX_RANGES"
            :key="r.id"
            class="cursor-pointer rounded-full px-5 py-2 border-2 font-semibold transition-colors"
            :class="form.paxRange === r.id ? 'bg-creamwhitebq text-darkorangebq border-creamwhitebq' : 'border-creamwhitebq/60 hover:border-creamwhitebq'"
          >
            <input v-model="form.paxRange" type="radio" name="paxRange" :value="r.id" class="sr-only" />
            {{ r.label }}
          </label>
        </div>

        <!-- Packages for the chosen guest range (scroll sideways on small screens) -->
        <div v-if="needsPackage" class="pb-6">
          <p :class="labelClass">Pick a package *</p>
          <p class="text-sm opacity-80 pb-2 md:hidden">Swipe to see all {{ visiblePackages.length }} packages →</p>
          <div class="flex gap-4 overflow-x-auto snap-x pb-3 -mx-1 px-1 md:grid md:grid-cols-2 xl:grid-cols-4 md:overflow-visible">
            <button
              v-for="p in visiblePackages"
              :key="p.name"
              type="button"
              @click="form.packageName = p.name"
              :aria-pressed="form.packageName === p.name"
              class="snap-start shrink-0 w-[80%] md:w-auto text-left rounded-2xl bg-creamwhitebq text-darkorangebq overflow-hidden border-4 transition-colors flex flex-col"
              :class="form.packageName === p.name ? 'border-creamyellowbq shadow-xl' : 'border-transparent opacity-90 hover:opacity-100'"
            >
              <div class="flex items-center justify-between px-4 py-2 bg-dullorangebq text-creamwhitebq">
                <span class="font-bold text-lg">{{ formatRM(p.price) }}</span>
                <span v-if="p.recommended" class="whitespace-nowrap text-[10px] font-bold uppercase tracking-wide bg-creamwhitebq text-orangebq rounded-full px-2 py-0.5">★ Recommended</span>
              </div>
              <div class="p-4 flex flex-col gap-3 text-sm flex-1">
                <p class="header-font font-bold text-xl leading-tight">{{ p.name }}</p>
                <p><span class="font-semibold">Serves:</span> {{ p.serves }}</p>
                <div>
                  <p class="font-semibold">Package includes:</p>
                  <p>{{ PACKAGE_INCLUDES.join(", ") }}</p>
                </div>
                <p class="text-xs italic opacity-80 mt-auto">
                  {{ p.mobileCart ? "Mobile cart included" : "Mobile cart not included" }}
                </p>
                <p v-if="form.packageName === p.name" class="font-bold">✓ Selected</p>
              </div>
            </button>
          </div>
        </div>
        <p v-else-if="form.paxRange === '200+'" class="pb-6 opacity-90">
          For more than 200 guests we'll put together a custom package — tell us
          about your event below and we'll send you a quote.
        </p>

        <p class="text-sm opacity-80 pb-4">Not sure about flavour or toppings yet? Leave them blank and we'll help you choose.</p>
        <label for="cf-flavour" :class="labelClass">Flavour (choose 1)</label>
        <select id="cf-flavour" v-model="form.flavour" :class="[inputClass, 'sm:max-w-sm mb-6']">
          <option value="">Not sure yet</option>
          <option v-for="f in FLAVOURS" :key="f" :value="f">{{ f }}</option>
        </select>

        <p :class="labelClass">
          Toppings (choose up to {{ MAX_TOPPINGS }})
          <span class="font-normal opacity-80">— {{ form.toppings.length }}/{{ MAX_TOPPINGS }} selected</span>
        </p>
        <div class="flex flex-wrap gap-2">
          <button
            v-for="t in TOPPINGS"
            :key="t"
            type="button"
            @click="toggleTopping(t)"
            :aria-pressed="form.toppings.includes(t)"
            :disabled="!form.toppings.includes(t) && form.toppings.length >= MAX_TOPPINGS"
            class="rounded-full px-4 py-1.5 text-sm border-2 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            :class="form.toppings.includes(t) ? 'bg-creamwhitebq text-darkorangebq border-creamwhitebq' : 'border-creamwhitebq/60 hover:border-creamwhitebq'"
          >
            {{ t }}
          </button>
        </div>
      </fieldset>

      <!-- Section: Anything else -->
      <fieldset class="min-w-0">
        <legend class="header-font font-semibold text-2xl xl:text-3xl pb-4">4. Anything else?</legend>
        <div class="grid grid-cols-1 gap-5">
          <div>
            <label for="cf-heard" :class="labelClass">How did you hear about us?</label>
            <input id="cf-heard" v-model="form.heardFrom" type="text" :class="inputClass" placeholder="Instagram, a friend, an event…" />
          </div>
          <div>
            <label for="cf-notes" :class="labelClass">Notes</label>
            <textarea id="cf-notes" v-model="form.notes" rows="4" :class="inputClass" placeholder="Add-on flavours, extended serving hours, dietary needs, budget…"></textarea>
          </div>
        </div>
      </fieldset>

      <div>
        <p v-if="triedSubmit && missing.length" class="pb-4 font-semibold">
          Please fill in: {{ missing.join(", ") }}.
        </p>
        <p v-if="status === 'error'" class="pb-4 font-semibold">
          Sorry, something went wrong sending your enquiry. Please try again, or
          email us at <a :href="`mailto:${CATERING_EMAIL}`" class="underline">{{ CATERING_EMAIL }}</a>.
        </p>
        <button
          type="submit"
          :disabled="status === 'sending'"
          class="bg-creamwhitebq text-darkorangebq font-semibold px-10 py-4 rounded-full hover:bg-creamyellowbq transition-colors duration-200 disabled:opacity-60"
        >
          {{ status === "sending" ? "Sending…" : "Send Catering Enquiry →" }}
        </button>
      </div>
    </form>
  </div>
</template>
