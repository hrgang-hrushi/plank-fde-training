import { defineCatalog } from "@json-render/core";
import { schema } from "@json-render/react/schema";
import { z } from "zod";

const tone = z.enum(["neutral", "success", "warning", "danger"]);
const point = z.object({ label: z.string(), value: z.number() });

/** The only elements and actions a generated WorkBot page can use. */
export const catalog = defineCatalog(schema, {
  components: {
    Page: {
      props: z.object({
        title: z.string(),
        description: z.string().nullable(),
      }),
      slots: ["default"],
      description: "Root container for one generated page. Use once.",
    },
    Stack: {
      props: z.object({ direction: z.enum(["horizontal", "vertical"]) }),
      slots: ["default"],
      description: "Arrange children in a row or column.",
    },
    Grid: {
      props: z.object({ columns: z.number().int().min(2).max(4) }),
      slots: ["default"],
      description: "Responsive grid with two to four columns.",
    },
    Card: {
      props: z.object({ title: z.string() }),
      slots: ["default"],
      description: "Group related metrics, charts, or content.",
    },
    Heading: {
      props: z.object({
        text: z.string(),
        level: z.union([z.literal(2), z.literal(3)]),
      }),
      description: "Section heading within a page.",
    },
    Text: {
      props: z.object({ text: z.string() }),
      description: "Short explanatory text. Never invent figures.",
    },
    Metric: {
      props: z.object({ label: z.string(), value: z.string() }),
      description: "KPI card for a verified value from request data.",
    },
    Progress: {
      props: z.object({ label: z.string(), value: z.number().min(0).max(100) }),
      description: "Labeled percentage progress bar.",
    },
    Badge: {
      props: z.object({ text: z.string(), tone }),
      description: "Small status label with a fixed tone.",
    },
    Alert: {
      props: z.object({ title: z.string(), message: z.string(), tone }),
      description: "Important status, empty state, or error message.",
    },
    Table: {
      props: z.object({
        title: z.string(),
        columns: z.array(z.string()).min(1).max(6),
        rows: z.array(z.array(z.string())).max(50),
      }),
      description: "Sortable, filterable table of real request records.",
    },
    BarChart: {
      props: z.object({ title: z.string(), points: z.array(point).max(20) }),
      description: "Compare request counts by a category, such as team.",
    },
    LineChart: {
      props: z.object({ title: z.string(), points: z.array(point).max(20) }),
      description: "Show a trend over time from actual request dates.",
    },
    PieChart: {
      props: z.object({ title: z.string(), points: z.array(point).max(12) }),
      description: "Show a part-to-whole breakdown of request counts.",
    },
    Timeline: {
      props: z.object({
        title: z.string(),
        items: z
          .array(
            z.object({
              label: z.string(),
              date: z.string(),
              detail: z.string(),
            }),
          )
          .max(20),
      }),
      description: "Chronological list of real requests.",
    },
    Tabs: {
      props: z.object({
        labels: z.array(z.string()).min(2).max(4),
        value: z.string(),
      }),
      description: "Switch between labeled views using bound state.",
    },
    Form: {
      props: z.object({ title: z.string(), description: z.string() }),
      slots: ["default"],
      description:
        "Validated request intake form. Place bound fields and submit button inside.",
    },
    Input: {
      props: z.object({
        label: z.string(),
        placeholder: z.string(),
        value: z.string(),
        required: z.boolean(),
      }),
      description: "Single-line text field; bind value to form state.",
    },
    Textarea: {
      props: z.object({
        label: z.string(),
        placeholder: z.string(),
        value: z.string(),
      }),
      description: "Multiline form field; bind value to form state.",
    },
    Select: {
      props: z.object({
        label: z.string(),
        value: z.string(),
        options: z.array(z.string()).min(1).max(10),
      }),
      description: "Select from approved team or priority values; bind value.",
    },
    Checkbox: {
      props: z.object({ label: z.string(), checked: z.boolean() }),
      description: "Boolean field bound to form state.",
    },
    Button: {
      props: z.object({
        label: z.string(),
        variant: z.enum(["primary", "secondary"]),
      }),
      description: "Trigger a declared action such as submit_request.",
    },
    Gallery: {
      props: z.object({
        title: z.string(),
        images: z.array(z.object({ src: z.string(), alt: z.string() })).max(8),
      }),
      description:
        "Gallery of approved image URLs; never include arbitrary remote images.",
    },
  },
  actions: {
    submit_request: {
      description: "Validate form values and create a real work request.",
    },
  },
});
