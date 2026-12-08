import React, { useCallback, useEffect, useRef, useState } from "react";
import { Form, Field, FormSpy } from "react-final-form";
import type { FormApi } from "final-form";
import { Button, ConfigProvider, Input, InputNumber, Select, theme } from "antd";
import { RenderCounter } from "@/components/RenderCounter";
import { LabChecklist } from "@/components/lab/LabChecklist";
import {
  LabComparisonStrip,
  readRenderCounters,
  useLabComparison,
  type LabMetricItem,
} from "@/components/lab/LabComparisonStrip";
import { LabDetailsAccordion } from "@/components/lab/LabDetailsAccordion";
import { LabModeToggle } from "@/components/lab/LabModeToggle";
import {
  INITIAL_PO_FORM_VALUES,
  PO_FORM_FIELDS,
  PO_LINE_ITEM_COUNT,
  PO_SECTIONS,
  PoFieldConfig,
  PoFormValues,
  TOTAL_PO_FIELD_COUNT,
  calculatePoSummary,
  validatePoForm,
} from "./poFormSchema";

type LabMode = "broken" | "optimized";

const INSTRUMENTED_FIELDS = new Set<keyof PoFormValues>([
  "orderQty",
  "supplierName",
  "internalRemarks",
]);

function formatCurrency(value: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(value);
}

interface FieldControlProps {
  field: PoFieldConfig;
  input: {
    name: string;
    value: string;
    onBlur: () => void;
    onChange: (value: string) => void;
    onFocus: () => void;
  };
  error?: string;
  touched?: boolean;
}

function PoFieldControl({ field, input, error, touched }: FieldControlProps) {
  const showError = Boolean(touched && error);
  const isInstrumented = INSTRUMENTED_FIELDS.has(field.name);

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor={`po-field-${field.name}`}
          className="text-xs font-medium text-neutral-700 dark:text-neutral-300"
        >
          {field.label}
          {field.required ? <span className="text-red-500 ml-0.5">*</span> : null}
        </label>
        {isInstrumented ? <RenderCounter label={`Field:${field.name}`} /> : null}
      </div>

      {field.type === "select" ? (
        <Select
          id={`po-field-${field.name}`}
          showSearch
          value={input.value || undefined}
          onBlur={input.onBlur}
          onFocus={input.onFocus}
          onChange={(val) => input.onChange(val ?? "")}
          status={showError ? "error" : undefined}
          options={field.options?.map((opt) => ({ label: opt, value: opt }))}
          className="w-full"
        />
      ) : field.type === "number" ? (
        <InputNumber
          id={`po-field-${field.name}`}
          value={input.value === "" ? null : Number(input.value)}
          onBlur={input.onBlur}
          onFocus={input.onFocus}
          onChange={(val) =>
            input.onChange(val === null || val === undefined ? "" : String(val))
          }
          status={showError ? "error" : undefined}
          className="w-full"
        />
      ) : field.name === "internalRemarks" ? (
        <Input.TextArea
          id={`po-field-${field.name}`}
          rows={1}
          value={input.value}
          onBlur={input.onBlur}
          onFocus={input.onFocus}
          onChange={(e) => input.onChange(e.target.value)}
          placeholder={field.placeholder}
          status={showError ? "error" : undefined}
        />
      ) : (
        <Input
          id={`po-field-${field.name}`}
          value={input.value}
          onBlur={input.onBlur}
          onFocus={input.onFocus}
          onChange={(e) => input.onChange(e.target.value)}
          placeholder={field.placeholder}
          status={showError ? "error" : undefined}
        />
      )}

      {showError ? <span className="text-xs text-red-500">{error}</span> : null}
    </div>
  );
}

// ============================================================================
// BROKEN MODE:
// - <Form> tanpa prop `subscription` (subscribe ke seluruh form state)
// - Membaca `values` & `invalid` di level root form
// - Setiap 1 keystroke me-re-render Form Root, Summary/Footer, dan semua 432 AntD Field
// ============================================================================
const LINE_ITEM_INDICES = Array.from({ length: PO_LINE_ITEM_COUNT }, (_, i) => i);
const PRIORITY_OPTIONS = [
  { label: "NORMAL", value: "NORMAL" },
  { label: "URGENT", value: "URGENT" },
  { label: "LINE-STOP", value: "LINE-STOP" },
];

function BrokenPoForm({
  onSubmit,
  formApiRef,
}: {
  onSubmit: (values: PoFormValues) => void;
  formApiRef: React.MutableRefObject<FormApi<PoFormValues> | null>;
}) {
  return (
    <Form<PoFormValues>
      onSubmit={onSubmit}
      initialValues={INITIAL_PO_FORM_VALUES}
      validate={validatePoForm}
    >
      {({ handleSubmit, form, values, submitting, invalid, dirty }) => {
        formApiRef.current = form;
        const summary = calculatePoSummary(values);

        return (
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-500/40 bg-red-500/10 p-3">
              <div className="text-xs text-red-700 dark:text-red-300">
                <strong>BROKEN — Full Form Subscription:</strong>{" "}
                <code>&lt;Form&gt;</code> tanpa <code>subscription</code>{" "}
                membuat setiap keystroke me-re-render Form Root + seluruh{" "}
                <strong>{TOTAL_PO_FIELD_COUNT} komponen Ant Design</strong>{" "}
                (32 header + 100 baris item).
              </div>
              <RenderCounter label="Form Root" />
            </div>

            {PO_SECTIONS.map((section) => {
              const sectionFields = PO_FORM_FIELDS.filter(
                (f) => f.section === section.key
              );
              return (
                <section
                  key={section.key}
                  className="rounded-lg border border-neutral-200 dark:border-neutral-800 p-4 space-y-3"
                >
                  <div>
                    <h2 className="text-sm font-semibold">{section.title}</h2>
                    <p className="text-xs text-neutral-500">{section.subtitle}</p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    {sectionFields.map((field) => (
                      <Field<string> key={field.name} name={field.name}>
                        {({ input, meta }) => (
                          <PoFieldControl
                            field={field}
                            input={{
                              name: input.name,
                              value: input.value,
                              onBlur: () => input.onBlur(),
                              onFocus: () => input.onFocus(),
                              onChange: (val) => input.onChange(val),
                            }}
                            error={meta.error}
                            touched={meta.touched}
                          />
                        )}
                      </Field>
                    ))}
                  </div>
                </section>
              );
            })}

            <section className="rounded-lg border border-neutral-200 dark:border-neutral-800 p-4 space-y-3">
              <div>
                <h2 className="text-sm font-semibold">
                  5. PO Line Items ({PO_LINE_ITEM_COUNT} Baris Editable &times; 4 Kolom ={" "}
                  {PO_LINE_ITEM_COUNT * 4} AntD Fields)
                </h2>
                <p className="text-xs text-neutral-500">
                  Simulasi tabel detail item PO skala besar di dalam form yang sama.
                </p>
              </div>
              <div className="max-h-[420px] overflow-y-auto space-y-2 pr-1">
                {LINE_ITEM_INDICES.map((idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-1 md:grid-cols-12 gap-2 items-center rounded border border-neutral-200 dark:border-neutral-800 p-2"
                  >
                    <div className="md:col-span-1 flex items-center gap-1.5 text-xs font-mono text-neutral-500">
                      <span>#{idx + 1}</span>
                      {idx === 0 || idx === PO_LINE_ITEM_COUNT - 1 ? (
                        <RenderCounter label={`Row:${idx}`} />
                      ) : null}
                    </div>
                    <div className="md:col-span-4">
                      <Field<string> name={`items[${idx}].partName`}>
                        {({ input }) => (
                          <Input
                            size="small"
                            value={input.value}
                            onBlur={() => input.onBlur()}
                            onFocus={() => input.onFocus()}
                            onChange={(e) => input.onChange(e.target.value)}
                          />
                        )}
                      </Field>
                    </div>
                    <div className="md:col-span-2">
                      <Field<string> name={`items[${idx}].qty`}>
                        {({ input }) => (
                          <InputNumber
                            size="small"
                            value={input.value === "" ? null : Number(input.value)}
                            onBlur={() => input.onBlur()}
                            onFocus={() => input.onFocus()}
                            onChange={(val) =>
                              input.onChange(
                                val === null || val === undefined ? "" : String(val)
                              )
                            }
                            className="w-full"
                          />
                        )}
                      </Field>
                    </div>
                    <div className="md:col-span-3">
                      <Field<string> name={`items[${idx}].unitPrice`}>
                        {({ input }) => (
                          <InputNumber
                            size="small"
                            value={input.value === "" ? null : Number(input.value)}
                            onBlur={() => input.onBlur()}
                            onFocus={() => input.onFocus()}
                            onChange={(val) =>
                              input.onChange(
                                val === null || val === undefined ? "" : String(val)
                              )
                            }
                            className="w-full"
                          />
                        )}
                      </Field>
                    </div>
                    <div className="md:col-span-2">
                      <Field<string> name={`items[${idx}].priority`}>
                        {({ input }) => (
                          <Select
                            size="small"
                            value={input.value || undefined}
                            onBlur={() => input.onBlur()}
                            onFocus={() => input.onFocus()}
                            onChange={(val) => input.onChange(val ?? "")}
                            options={PRIORITY_OPTIONS}
                            className="w-full"
                          />
                        )}
                      </Field>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900/50 p-4">
              <div className="space-y-1 text-xs">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-sm">PO Summary</span>
                  <RenderCounter label="Summary/Footer" />
                </div>
                <p className="text-neutral-500">
                  Gross: {formatCurrency(summary.grossAmount)} | Tax:{" "}
                  {formatCurrency(summary.taxAmount)} |{" "}
                  <strong className="text-neutral-900 dark:text-neutral-100">
                    Grand Total: {formatCurrency(summary.grandTotal)}
                  </strong>
                </p>
              </div>
              <Button
                type="primary"
                htmlType="submit"
                disabled={submitting || invalid}
              >
                {dirty ? "Save PO Changes" : "Submit PO"}
              </Button>
            </div>
          </form>
        );
      }}
    </Form>
  );
}

// ============================================================================
// OPTIMIZED MODE:
// - <Form subscription={{ submitting: true }}> agar root form tidak re-render
// - Setiap field dibungkus React.memo + <Field subscription={{ value, error, touched }}>
// - Summary/Footer diisolasi via <FormSpy subscription={{ values, dirty, invalid, submitting }}>
// ============================================================================
const MemoizedPoField = React.memo(function MemoizedPoField({
  field,
}: {
  field: PoFieldConfig;
}) {
  return (
    <Field<string>
      name={field.name}
      subscription={{ value: true, error: true, touched: true }}
    >
      {({ input, meta }) => (
        <PoFieldControl
          field={field}
          input={{
            name: input.name,
            value: input.value,
            onBlur: () => input.onBlur(),
            onFocus: () => input.onFocus(),
            onChange: (val) => input.onChange(val),
          }}
          error={meta.error}
          touched={meta.touched}
        />
      )}
    </Field>
  );
});

const MemoizedPoSections = React.memo(function MemoizedPoSections() {
  return (
    <>
      {PO_SECTIONS.map((section) => {
        const sectionFields = PO_FORM_FIELDS.filter(
          (f) => f.section === section.key
        );
        return (
          <section
            key={section.key}
            className="rounded-lg border border-neutral-200 dark:border-neutral-800 p-4 space-y-3"
          >
            <div>
              <h2 className="text-sm font-semibold">{section.title}</h2>
              <p className="text-xs text-neutral-500">{section.subtitle}</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {sectionFields.map((field) => (
                <MemoizedPoField key={field.name} field={field} />
              ))}
            </div>
          </section>
        );
      })}
    </>
  );
});

const MemoizedPoLineItemRow = React.memo(function MemoizedPoLineItemRow({
  idx,
}: {
  idx: number;
}) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-12 gap-2 items-center rounded border border-neutral-200 dark:border-neutral-800 p-2">
      <div className="md:col-span-1 flex items-center gap-1.5 text-xs font-mono text-neutral-500">
        <span>#{idx + 1}</span>
        {idx === 0 || idx === PO_LINE_ITEM_COUNT - 1 ? (
          <RenderCounter label={`Row:${idx}`} />
        ) : null}
      </div>
      <div className="md:col-span-4">
        <Field<string>
          name={`items[${idx}].partName`}
          subscription={{ value: true }}
        >
          {({ input }) => (
            <Input
              size="small"
              value={input.value}
              onBlur={() => input.onBlur()}
              onFocus={() => input.onFocus()}
              onChange={(e) => input.onChange(e.target.value)}
            />
          )}
        </Field>
      </div>
      <div className="md:col-span-2">
        <Field<string> name={`items[${idx}].qty`} subscription={{ value: true }}>
          {({ input }) => (
            <InputNumber
              size="small"
              value={input.value === "" ? null : Number(input.value)}
              onBlur={() => input.onBlur()}
              onFocus={() => input.onFocus()}
              onChange={(val) =>
                input.onChange(
                  val === null || val === undefined ? "" : String(val)
                )
              }
              className="w-full"
            />
          )}
        </Field>
      </div>
      <div className="md:col-span-3">
        <Field<string>
          name={`items[${idx}].unitPrice`}
          subscription={{ value: true }}
        >
          {({ input }) => (
            <InputNumber
              size="small"
              value={input.value === "" ? null : Number(input.value)}
              onBlur={() => input.onBlur()}
              onFocus={() => input.onFocus()}
              onChange={(val) =>
                input.onChange(
                  val === null || val === undefined ? "" : String(val)
                )
              }
              className="w-full"
            />
          )}
        </Field>
      </div>
      <div className="md:col-span-2">
        <Field<string>
          name={`items[${idx}].priority`}
          subscription={{ value: true }}
        >
          {({ input }) => (
            <Select
              size="small"
              value={input.value || undefined}
              onBlur={() => input.onBlur()}
              onFocus={() => input.onFocus()}
              onChange={(val) => input.onChange(val ?? "")}
              options={PRIORITY_OPTIONS}
              className="w-full"
            />
          )}
        </Field>
      </div>
    </div>
  );
});

const MemoizedPoLineItems = React.memo(function MemoizedPoLineItems() {
  return (
    <section className="rounded-lg border border-neutral-200 dark:border-neutral-800 p-4 space-y-3">
      <div>
        <h2 className="text-sm font-semibold">
          5. PO Line Items ({PO_LINE_ITEM_COUNT} Baris Editable &times; 4 Kolom ={" "}
          {PO_LINE_ITEM_COUNT * 4} AntD Fields)
        </h2>
        <p className="text-xs text-neutral-500">
          Setiap baris dibungkus <code>React.memo</code> dengan{" "}
          <code>&lt;Field subscription=&#123;&#123; value: true &#125;&#125;&gt;</code>.
        </p>
      </div>
      <div className="max-h-[420px] overflow-y-auto space-y-2 pr-1">
        {LINE_ITEM_INDICES.map((idx) => (
          <MemoizedPoLineItemRow key={idx} idx={idx} />
        ))}
      </div>
    </section>
  );
});

const OptimizedPoFooter = React.memo(function OptimizedPoFooter() {
  return (
    <FormSpy<PoFormValues>
      subscription={{ values: true, dirty: true, invalid: true, submitting: true }}
    >
      {({ values, dirty, invalid, submitting }) => {
        const summary = calculatePoSummary(values);

        return (
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900/50 p-4">
            <div className="space-y-1 text-xs">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-sm">PO Summary</span>
                <RenderCounter label="Summary/Footer" />
              </div>
              <p className="text-neutral-500">
                Gross: {formatCurrency(summary.grossAmount)} | Tax:{" "}
                {formatCurrency(summary.taxAmount)} |{" "}
                <strong className="text-neutral-900 dark:text-neutral-100">
                  Grand Total: {formatCurrency(summary.grandTotal)}
                </strong>
              </p>
            </div>
            <Button
              type="primary"
              htmlType="submit"
              disabled={submitting || invalid}
              className="!bg-emerald-600 hover:!bg-emerald-500"
            >
              {dirty ? "Save PO Changes" : "Submit PO"}
            </Button>
          </div>
        );
      }}
    </FormSpy>
  );
});

function OptimizedPoForm({
  onSubmit,
  formApiRef,
}: {
  onSubmit: (values: PoFormValues) => void;
  formApiRef: React.MutableRefObject<FormApi<PoFormValues> | null>;
}) {
  return (
    <Form<PoFormValues>
      onSubmit={onSubmit}
      initialValues={INITIAL_PO_FORM_VALUES}
      validate={validatePoForm}
      subscription={{ submitting: true }}
    >
      {({ handleSubmit, form }) => {
        formApiRef.current = form;
        return (
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3">
              <div className="text-xs text-emerald-700 dark:text-emerald-300">
                <strong>OPTIMIZED — Granular Field Subscription:</strong>{" "}
                <code>&lt;Form subscription=&#123;&#123; submitting: true &#125;&#125;&gt;</code>{" "}
                + <code>React.memo</code> + <code>&lt;FormSpy&gt;</code> mengisolasi re-render hanya ke komponen Ant Design yang diketik.
              </div>
              <RenderCounter label="Form Root" />
            </div>

            <MemoizedPoSections />
            <MemoizedPoLineItems />
            <OptimizedPoFooter />
          </form>
        );
      }}
    </Form>
  );
}

export function FormRerenderLab() {
  const [mode, setMode] = useState<LabMode>("broken");
  const [resetKey, setResetKey] = useState(0);
  const [lastSubmitted, setLastSubmitted] = useState<string | null>(null);
  const [isSimulating, setIsSimulating] = useState(false);
  const [isDark, setIsDark] = useState(false);
  const formApiRef = useRef<FormApi<PoFormValues> | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const { snapshots, recordSnapshot, clearSnapshots } =
    useLabComparison("exp-04");

  const getCurrentMetrics = (): LabMetricItem[] => {
    const counts = readRenderCounters(containerRef.current);
    const totalRenders = Object.values(counts).reduce((sum, n) => sum + n, 0);
    const maxSingle = Math.max(0, ...Object.values(counts));
    return [
      {
        label: "Total Renders",
        value: `${totalRenders}x`,
        numericValue: totalRenders,
      },
      {
        label: "Peak Counter",
        value: `${maxSingle}x`,
        numericValue: maxSingle,
      },
      {
        label: "Counters Tracked",
        value: Object.keys(counts).length,
      },
    ];
  };

  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    setIsDark(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setIsDark(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const handleModeChange = (nextMode: LabMode) => {
    if (isSimulating) return;
    if (nextMode !== mode) {
      const counts = readRenderCounters(containerRef.current);
      if (Object.keys(counts).length > 0) {
        recordSnapshot(mode, getCurrentMetrics());
      }
    }
    setMode(nextMode);
    setResetKey((k) => k + 1);
    setLastSubmitted(null);
  };

  const handleResetCounters = () => {
    if (isSimulating) return;
    setResetKey((k) => k + 1);
    setLastSubmitted(null);
  };

  const handleSimulateBurst = async () => {
    const form = formApiRef.current;
    if (!form || isSimulating) return;

    setIsSimulating(true);
    for (let i = 1; i <= 20; i += 1) {
      form.change("orderQty", String(1500 + i));
      await new Promise((resolve) => setTimeout(resolve, 25));
    }
    setIsSimulating(false);
  };

  const handleSubmit = useCallback((values: PoFormValues) => {
    const summary = calculatePoSummary(values);
    setLastSubmitted(
      `PO ${values.poNumber} (${values.supplierName}) — Qty ${values.orderQty}, Grand Total ${formatCurrency(summary.grandTotal)}`
    );
  }, []);

  return (
    <ConfigProvider
      theme={{
        algorithm: isDark ? theme.darkAlgorithm : theme.defaultAlgorithm,
      }}
    >
      <div ref={containerRef} className="space-y-5">
        <LabModeToggle
          mode={mode}
          onChange={handleModeChange}
          brokenLabel="Broken Mode (Full Subscription)"
          optimizedLabel="Optimized Mode (Granular Subscription)"
          brokenHint={`Setiap ketukan tombol memicu seluruh ${TOTAL_PO_FIELD_COUNT} komponen Ant Design ikut render ulang karena <Form> tidak membatasi subscription.`}
          optimizedHint="Subscription granular (<Form subscription={{ submitting: true }}> + React.memo + <FormSpy>) mengisolasi render hanya ke field yang diketik."
          rightSlot={
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={isSimulating}
                onClick={handleSimulateBurst}
                className="rounded-md bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-700 disabled:opacity-50"
              >
                {isSimulating
                  ? "Simulating 20 Keystrokes..."
                  : "Simulate 20 Keystrokes (Order Qty)"}
              </button>
              <button
                type="button"
                disabled={isSimulating}
                onClick={handleResetCounters}
                className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium hover:bg-slate-100 disabled:opacity-50 dark:border-zinc-700 dark:hover:bg-zinc-800"
              >
                Reset Render Counters
              </button>
            </div>
          }
        />

        <LabChecklist
          steps={[
            "Di Broken Mode, klik Simulate 20 Keystrokes (Order Qty) atau ketik langsung di field.",
            "Lihat RenderCounter pada field lain (Supplier Name, Internal Remarks, Summary/Footer) ikut naik 20x+.",
            "Pindah ke Optimized Mode lalu jalankan Simulate 20 Keystrokes lagi untuk melihat perbedaannya.",
          ]}
          targetNote="Di Optimized Mode, mengetik di Order Qty hanya me-render field Order Qty dan Summary/Footer (via FormSpy), field lain tetap 1x."
        />

        <LabComparisonStrip
          mode={mode}
          snapshots={snapshots}
          onRecordCurrent={() => recordSnapshot(mode, getCurrentMetrics())}
          onClear={clearSnapshots}
        />

        {lastSubmitted ? (
          <div className="rounded-md border border-sky-500/40 bg-sky-500/10 p-3 text-xs text-sky-800 dark:text-sky-300">
            <strong>Submitted:</strong> {lastSubmitted}
          </div>
        ) : null}

        <div key={`${mode}-${resetKey}`}>
          {mode === "broken" ? (
            <BrokenPoForm onSubmit={handleSubmit} formApiRef={formApiRef} />
          ) : (
            <OptimizedPoForm onSubmit={handleSubmit} formApiRef={formApiRef} />
          )}
        </div>

        <LabDetailsAccordion title="Catatan Teknis: Subscription Granular di react-final-form">
          <ul className="list-disc space-y-1.5 pl-4">
            <li>
              <strong>Broken:</strong> Secara default <code>&lt;Form&gt;</code>{" "}
              berlangganan semua state (<code>values</code>, <code>errors</code>,{" "}
              <code>touched</code>), sehingga setiap perubahan memanggil ulang
              render prop form.
            </li>
            <li>
              <strong>Optimized:</strong> Batasi{" "}
              <code>&lt;Form subscription=&#123;&#123; submitting: true &#125;&#125;&gt;</code>
              , bungkus section dengan <code>React.memo</code>, dan gunakan{" "}
              <code>&lt;FormSpy&gt;</code> khusus di bagian Summary/Footer.
            </li>
          </ul>
        </LabDetailsAccordion>
      </div>
    </ConfigProvider>
  );
}
