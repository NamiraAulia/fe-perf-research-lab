# Lab 4 Analysis Report: Form Re-render (`react-final-form`)

**Experiment:** `exp/04-form-rerender`  
**Files:**
- `src/experiments/04-form-rerender/poFormSchema.ts`
- `src/experiments/04-form-rerender/FormRerenderLab.tsx`
- `src/pages/exp/04-form-rerender.tsx`

---

## 1. Perbandingan Kode: Broken vs Optimized

### Broken Mode (`BrokenPoForm`)
`<Form>` tanpa prop `subscription` otomatis berlangganan ke seluruh state form (`values`, `errors`, `touched`, `dirty`, `invalid`, dll.). Karena `values` dan semua `<Field>` berada langsung di dalam render prop root, **setiap 1 keystroke me-re-render Form Root + Summary + seluruh 32 komponen Ant Design**.

```tsx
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
        <RenderCounter label="Form Root" />

        {PO_SECTIONS.map((section) => (
          <section key={section.key}>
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
          </section>
        ))}

        {/* Summary & Submit Button ikut re-render bersama root form */}
        <Button type="primary" htmlType="submit" disabled={submitting || invalid}>
          {dirty ? "Save PO Changes" : "Submit PO"}
        </Button>
      </form>
    );
  }}
</Form>
```

---

### Optimized Mode (`OptimizedPoForm`)
1. Root `<Form>` hanya berlangganan `subscription={{ submitting: true }}` sehingga tidak ikut re-render saat user mengetik.
2. Setiap field dibungkus `React.memo` (`MemoizedPoField`) dan hanya subscribe ke `{ value: true, error: true, touched: true }`.
3. Summary & tombol Submit diisolasi ke `OptimizedPoFooter` menggunakan `<FormSpy>` agar perubahan `values`/`dirty`/`invalid` tidak memicu re-render ke 31 sibling field lainnya.

```tsx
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
      {PO_SECTIONS.map((section) => (
        <section key={section.key}>
          {sectionFields.map((field) => (
            <MemoizedPoField key={field.name} field={field} />
          ))}
        </section>
      ))}
    </>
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
          <div>
            <RenderCounter label="Summary/Footer" />
            <span>Grand Total: {formatCurrency(summary.grandTotal)}</span>
            <Button type="primary" htmlType="submit" disabled={submitting || invalid}>
              {dirty ? "Save PO Changes" : "Submit PO"}
            </Button>
          </div>
        );
      }}
    </FormSpy>
  );
});

function OptimizedPoForm({ onSubmit, formApiRef }: Props) {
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
            <RenderCounter label="Form Root" />
            <MemoizedPoSections />
            <OptimizedPoFooter />
          </form>
        );
      }}
    </Form>
  );
}
```

---

## 2. Temuan Audit Runtime (Chrome DevTools Performance — `antd` 32 Fields)

1. **Render Propagation:**
   - Pada **Broken Mode**, `Form Root` mencatat **`33x`** render selama simulasi input & submit, yang berarti seluruh 32 komponen Ant Design (`Input`, `InputNumber`, `Select`) ikut ter-render ulang di setiap perubahan form.
   - Pada **Optimized Mode**, `Form Root` hanya **`3x`** (turun **-90.9%**), hanya terpicu saat mount dan transisi `submitting`.
2. **Main Thread Cost:**
   - **Scripting** turun dari **`258 ms`** menjadi **`133 ms`** (**-48.4%**).
   - **Rendering** turun dari **`125 ms`** menjadi **`114 ms`** (**-8.8%**).
   - **INP** turun dari **`50 ms`** menjadi **`45 ms`** (**-10.0%**).
   - Pada perangkat CPU cepat dengan 32 field, INP masih berada di ~45–50 ms, namun selisih **Scripting hampir 2x lipat (`258 ms` vs `133 ms`)** menjadi indikator langsung bahwa pada form ERP skala lebih besar (`50–100+` field atau dengan `FieldArray` / CPU throttling 4x), Broken Mode akan mudah melewati ambang INP > 200 ms.
