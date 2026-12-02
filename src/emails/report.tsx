import {
  Body,
  Button,
  Column,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Link,
  Preview,
  Row,
  Section,
  Text,
} from "react-email";

// Email-safe Orbit palette (inline styles; most clients ignore CSS variables).
const c = {
  bg: "#02040a",
  surface: "#0b1222",
  line: "#1c2538",
  text: "#eef2ff",
  text2: "#b8c2da",
  accent: "#fb923c",
  income: "#34d399",
  danger: "#f87171",
  gold: "#f2c45a",
};
const font = "'Manrope', 'Segoe UI', 'Noto Sans Thai', Helvetica, Arial, sans-serif";
const display = "'Unbounded', 'Segoe UI', 'Noto Sans Thai', Helvetica, Arial, sans-serif";

export type ReportEmailProps = {
  kind: "daily" | "weekly" | "monthly" | "test" | "budget";
  locale: "en" | "th";
  title: string;
  subtitle: string;
  preview: string;
  totals?: { income: string; expense: string; net: string; netNegative: boolean };
  compare?: string | null;
  categories?: { name: string; amount: string; pct: number }[];
  transactions?: { label: string; meta: string; amount: string; income: boolean }[];
  budgets?: { name: string; line: string; pct: number; over: boolean }[];
  alert?: string | null;
  reviewCount?: number;
  ctaUrl: string;
  settingsUrl: string;
};

const L = {
  en: {
    income: "Income",
    expense: "Expense",
    net: "Net",
    categories: "Where it went",
    tx: "Transactions",
    budgets: "Budgets",
    review: (n: number) => `${n} transaction${n === 1 ? "" : "s"} need review`,
    open: "Open jot",
    manage: "Email settings",
    footer: "You get this because email reports are on in jot.",
  },
  th: {
    income: "รายรับ",
    expense: "รายจ่าย",
    net: "สุทธิ",
    categories: "ใช้ไปกับอะไร",
    tx: "รายการ",
    budgets: "งบประมาณ",
    review: (n: number) => `มี ${n} รายการรอตรวจสอบ`,
    open: "เปิด jot",
    manage: "ตั้งค่าอีเมล",
    footer: "คุณได้รับอีเมลนี้เพราะเปิดรายงานทางอีเมลไว้ใน jot",
  },
};

function Bar({ pct, color }: { pct: number; color: string }) {
  const w = Math.max(2, Math.min(100, Math.round(pct * 100)));
  return (
    <table width="100%" cellPadding={0} cellSpacing={0} role="presentation" style={{ borderCollapse: "collapse" }}>
      <tbody>
        <tr>
          <td style={{ background: c.line, borderRadius: 999, height: 6, padding: 0 }}>
            <table width={`${w}%`} cellPadding={0} cellSpacing={0} role="presentation">
              <tbody>
                <tr>
                  <td
                    style={{ background: color, borderRadius: 999, height: 6, padding: 0, fontSize: 0, lineHeight: 0 }}
                  >
                    &nbsp;
                  </td>
                </tr>
              </tbody>
            </table>
          </td>
        </tr>
      </tbody>
    </table>
  );
}

export function ReportEmail(p: ReportEmailProps) {
  const l = L[p.locale];
  const h2 = {
    fontFamily: display,
    color: c.text,
    fontSize: 14,
    margin: "24px 0 10px",
    letterSpacing: "0.04em",
    textTransform: "uppercase" as const,
  };
  return (
    <Html lang={p.locale}>
      <Head />
      <Preview>{p.preview}</Preview>
      <Body style={{ background: c.bg, fontFamily: font, color: c.text, margin: 0, padding: "24px 0" }}>
        <Container style={{ maxWidth: 560, margin: "0 auto", padding: "0 16px" }}>
          <Text style={{ fontFamily: display, fontWeight: 700, fontSize: 18, margin: "0 0 20px", color: c.text }}>
            <span style={{ color: c.accent }}>●</span> jot
          </Text>
          <Section style={{ background: c.surface, border: `1px solid ${c.line}`, borderRadius: 16, padding: "24px" }}>
            <Text
              style={{ color: c.accent, fontSize: 12, letterSpacing: "0.18em", textTransform: "uppercase", margin: 0 }}
            >
              {p.subtitle}
            </Text>
            <Heading
              as="h1"
              style={{ fontFamily: display, fontSize: 24, lineHeight: 1.3, margin: "6px 0 0", color: c.text }}
            >
              {p.title}
            </Heading>

            {p.alert && (
              <Text
                style={{
                  background: "rgba(248,113,113,0.12)",
                  border: `1px solid ${c.danger}`,
                  borderRadius: 12,
                  padding: "12px 14px",
                  color: c.text,
                  fontSize: 14,
                }}
              >
                {p.alert}
              </Text>
            )}

            {p.totals && (
              <Row style={{ marginTop: 20 }}>
                {[
                  [l.income, p.totals.income, c.income],
                  [l.expense, p.totals.expense, c.text],
                  [l.net, p.totals.net, p.totals.netNegative ? c.danger : c.text],
                ].map(([label, value, color]) => (
                  <Column key={label} style={{ width: "33%", verticalAlign: "top" }}>
                    <Text style={{ color: c.text2, fontSize: 12, margin: 0 }}>{label}</Text>
                    <Text style={{ fontFamily: display, color, fontSize: 18, fontWeight: 700, margin: "2px 0 0" }}>
                      {value}
                    </Text>
                  </Column>
                ))}
              </Row>
            )}
            {p.compare && <Text style={{ color: c.text2, fontSize: 13, margin: "12px 0 0" }}>{p.compare}</Text>}

            {p.reviewCount ? (
              <Text style={{ color: "#c4b5fd", fontSize: 13, margin: "12px 0 0" }}>● {l.review(p.reviewCount)}</Text>
            ) : null}

            {p.categories && p.categories.length > 0 && (
              <>
                <Heading as="h2" style={h2}>
                  {l.categories}
                </Heading>
                {p.categories.map((cat) => (
                  <Section key={cat.name} style={{ marginBottom: 10 }}>
                    <Row>
                      <Column>
                        <Text style={{ margin: 0, fontSize: 14, color: c.text }}>{cat.name}</Text>
                      </Column>
                      <Column align="right">
                        <Text style={{ margin: 0, fontSize: 14, color: c.text }}>{cat.amount}</Text>
                      </Column>
                    </Row>
                    <Bar pct={cat.pct} color={c.accent} />
                  </Section>
                ))}
              </>
            )}

            {p.budgets && p.budgets.length > 0 && (
              <>
                <Heading as="h2" style={h2}>
                  {l.budgets}
                </Heading>
                {p.budgets.map((b) => (
                  <Section key={b.name} style={{ marginBottom: 10 }}>
                    <Row>
                      <Column>
                        <Text style={{ margin: 0, fontSize: 14, color: c.text }}>{b.name}</Text>
                      </Column>
                      <Column align="right">
                        <Text style={{ margin: 0, fontSize: 13, color: b.over ? c.danger : c.text2 }}>{b.line}</Text>
                      </Column>
                    </Row>
                    <Bar pct={b.pct} color={b.over ? c.danger : b.pct >= 0.8 ? c.gold : c.income} />
                  </Section>
                ))}
              </>
            )}

            {p.transactions && p.transactions.length > 0 && (
              <>
                <Heading as="h2" style={h2}>
                  {l.tx}
                </Heading>
                {p.transactions.map((tx, i) => (
                  <Row key={`${tx.label}-${i}`} style={{ borderTop: i ? `1px solid ${c.line}` : undefined }}>
                    <Column style={{ padding: "8px 0" }}>
                      <Text style={{ margin: 0, fontSize: 14, color: c.text }}>{tx.label}</Text>
                      <Text style={{ margin: 0, fontSize: 12, color: c.text2 }}>{tx.meta}</Text>
                    </Column>
                    <Column align="right" style={{ padding: "8px 0" }}>
                      <Text style={{ margin: 0, fontSize: 14, fontWeight: 700, color: tx.income ? c.income : c.text }}>
                        {tx.amount}
                      </Text>
                    </Column>
                  </Row>
                ))}
              </>
            )}

            <Section style={{ marginTop: 24 }}>
              <Button
                href={p.ctaUrl}
                style={{
                  background: c.accent,
                  color: "#1a0d02",
                  borderRadius: 999,
                  padding: "12px 22px",
                  fontWeight: 700,
                  fontSize: 14,
                }}
              >
                {l.open}
              </Button>
            </Section>
          </Section>
          <Hr style={{ borderColor: c.line, margin: "24px 0 12px" }} />
          <Text style={{ color: c.text2, fontSize: 12, margin: 0 }}>
            {l.footer}{" "}
            <Link href={p.settingsUrl} style={{ color: c.accent }}>
              {l.manage}
            </Link>
          </Text>
        </Container>
      </Body>
    </Html>
  );
}

ReportEmail.PreviewProps = {
  kind: "daily",
  locale: "en",
  title: "Wednesday, 3 Dec",
  subtitle: "Daily summary",
  preview: "Spent ฿1,240 today",
  totals: { income: "฿0.00", expense: "฿1,240.00", net: "-฿1,240.00", netNegative: true },
  compare: "Month so far: ฿18,400 spent of ฿25,000 budget",
  categories: [
    { name: "Food & Drink", amount: "฿540", pct: 0.44 },
    { name: "Transport", amount: "฿400", pct: 0.32 },
  ],
  transactions: [{ label: "Coffee shop", meta: "Food & Drink · 09:12", amount: "-฿85.00", income: false }],
  budgets: [{ name: "Food & Drink", line: "฿6,200 of ฿7,000", pct: 0.88, over: false }],
  reviewCount: 2,
  ctaUrl: "https://jot.example.com",
  settingsUrl: "https://jot.example.com/settings",
} satisfies ReportEmailProps;

export default ReportEmail;
