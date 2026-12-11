import path from "node:path";
import {
  Document,
  Font,
  Image,
  Page,
  StyleSheet,
  Text,
  View,
  renderToBuffer,
} from "@react-pdf/renderer";
import { toBlocks } from "@/lib/contract/blocks";
import { contractRef, formatDate, formatMoney, formatTimestamp } from "@/lib/format";
import { DocPdf } from "@/lib/pdf/doc-pdf";
import type { Branding, Contract, Signature } from "@/lib/types";

// Fonts live in /fonts (SIL Open Font License).
// Source Serif 4 for the agreement text, Noto Serif Bengali as fallback for
// Bangla names; Noto Sans for small labels.
const fontDir = path.join(process.cwd(), "fonts");
Font.register({
  family: "SourceSerif",
  fonts: [
    { src: path.join(fontDir, "SourceSerif4-Regular.woff") },
    { src: path.join(fontDir, "SourceSerif4-SemiBold.woff"), fontWeight: 600 },
    { src: path.join(fontDir, "SourceSerif4-Bold.woff"), fontWeight: 700 },
  ],
});
Font.register({
  family: "NotoSerifBengali",
  fonts: [
    { src: path.join(fontDir, "NotoSerifBengali-Regular.woff") },
    { src: path.join(fontDir, "NotoSerifBengali-Bold.woff"), fontWeight: 700 },
  ],
});
Font.register({
  family: "NotoSans",
  fonts: [
    { src: path.join(fontDir, "NotoSans-Regular.woff") },
    { src: path.join(fontDir, "NotoSans-Bold.woff"), fontWeight: 700 },
  ],
});
// Bengali sans for names and Bengali text. Hind Siliguri, because the PDF
// engine breaks Noto Sans Bengali conjuncts (ক্ত, স্প, ক্ষ ...).
const docFontDir = path.join(process.cwd(), "public", "fonts", "doc");
Font.register({
  family: "NotoSansBengali",
  fonts: [
    { src: path.join(docFontDir, "hind-siliguri-400.woff") },
    { src: path.join(docFontDir, "hind-siliguri-700.woff"), fontWeight: 700 },
  ],
});
Font.registerHyphenationCallback((word) => [word]);

const C = {
  brand: "#006a4e",
  brandDark: "#0b5240",
  gold: "#c9a227",
  seal: "#cc2539",
  ink: "#17211d",
  body: "#273330",
  muted: "#64748b",
  line: "#d9dee3",
  paper: "#fbf8f1",
};
const SERIF = ["SourceSerif", "NotoSerifBengali"];
const SANS = ["NotoSans", "NotoSansBengali"];

const s = StyleSheet.create({
  page: {
    fontFamily: SERIF,
    fontSize: 10.5,
    lineHeight: 1.6,
    paddingTop: 46,
    paddingBottom: 64,
    paddingHorizontal: 56,
    color: C.body,
  },
  topBar: { position: "absolute", top: 0, left: 0, right: 0, height: 6, backgroundColor: C.brandDark },

  // Letterhead
  lhRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
  lhLeft: { flexDirection: "row", alignItems: "center", maxWidth: "68%" },
  logo: { maxHeight: 46, maxWidth: 120, objectFit: "contain", marginRight: 12 },
  mono: {
    width: 44,
    height: 44,
    borderRadius: 8,
    backgroundColor: C.brandDark,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  monoText: { fontSize: 17, fontWeight: 600, color: "#f3e6bf", letterSpacing: 1 },
  bizName: { fontSize: 16, fontWeight: 700, color: C.ink, lineHeight: 1.2 },
  bizPerson: { fontSize: 9.5, color: C.muted },
  contact: { fontFamily: SANS, fontSize: 7.5, color: C.muted, marginTop: 2, lineHeight: 1.4 },
  lhRight: { alignItems: "flex-end" },
  lhLabel: { fontFamily: SANS, fontSize: 7.5, fontWeight: 700, color: C.brandDark, letterSpacing: 2 },
  lhMeta: { fontFamily: SANS, fontSize: 8, color: C.muted, marginTop: 2 },
  ruleThick: { height: 2.5, backgroundColor: C.brandDark, marginTop: 16 },
  ruleThin: { height: 0.75, backgroundColor: C.gold, marginTop: 2 },

  // Title + key terms
  title: {
    fontSize: 17,
    fontWeight: 700,
    textAlign: "center",
    letterSpacing: 1.6,
    color: C.ink,
    marginTop: 26,
  },
  ornament: { flexDirection: "row", alignItems: "center", justifyContent: "center", marginTop: 8 },
  ornLine: { width: 44, height: 0.75, backgroundColor: C.gold },
  ornDiamond: { width: 4, height: 4, backgroundColor: C.gold, transform: "rotate(45deg)", marginHorizontal: 6 },
  terms: {
    flexDirection: "row",
    marginTop: 18,
    marginBottom: 14,
    borderWidth: 0.75,
    borderColor: C.line,
    borderRadius: 6,
    backgroundColor: C.paper,
  },
  term: { flex: 1, paddingVertical: 7, paddingHorizontal: 9 },
  termBorder: { borderLeftWidth: 0.75, borderLeftColor: C.line },
  termKey: { fontFamily: SANS, fontSize: 6.5, fontWeight: 700, color: C.muted, letterSpacing: 1 },
  termVal: { fontFamily: SANS, fontSize: 9, fontWeight: 700, color: C.ink, marginTop: 2, lineHeight: 1.3 },

  // Body
  heading: { flexDirection: "row", marginTop: 14, marginBottom: 4 },
  headNum: { fontSize: 10.5, fontWeight: 600, color: C.brand, width: 22 },
  headText: { fontSize: 10.5, fontWeight: 700, color: C.ink, letterSpacing: 0.8, flex: 1 },
  paragraph: { marginBottom: 6, textAlign: "justify" },
  item: { flexDirection: "row", marginBottom: 3, paddingLeft: 10 },
  bullet: { width: 3.5, height: 3.5, backgroundColor: C.brand, transform: "rotate(45deg)", marginTop: 6, marginRight: 9 },
  itemText: { flex: 1 },

  // Execution
  exec: { marginTop: 22, borderTopWidth: 0.75, borderTopColor: C.line, paddingTop: 14 },
  witness: { fontSize: 9.5, color: C.muted, textAlign: "center" },
  sigRow: { flexDirection: "row", marginTop: 18 },
  sigCol: { flex: 1 },
  sigGap: { width: 28 },
  sigLabel: { fontFamily: SANS, fontSize: 7, fontWeight: 700, color: C.muted, letterSpacing: 1.4 },
  sigArea: {
    height: 56,
    borderBottomWidth: 0.9,
    borderBottomColor: "#94a3b8",
    justifyContent: "flex-end",
    marginTop: 4,
  },
  sigImage: { maxHeight: 50, maxWidth: 190, objectFit: "contain", objectPosition: "left bottom" },
  sigTyped: { fontSize: 17, color: C.ink, paddingBottom: 2 },
  sigName: { fontSize: 10.5, fontWeight: 700, color: C.ink, marginTop: 5 },
  sigDate: { fontFamily: SANS, fontSize: 7.5, color: C.muted },
  stamp: {
    position: "absolute",
    top: -12,
    right: 0,
    borderWidth: 2,
    borderColor: C.seal,
    borderRadius: 4,
    paddingVertical: 2,
    paddingHorizontal: 8,
    transform: "rotate(-8deg)",
    opacity: 0.8,
  },
  stampText: { fontSize: 12, fontWeight: 700, color: C.seal, letterSpacing: 3 },

  // Audit trail
  audit: { marginTop: 22, borderWidth: 0.75, borderColor: C.line, borderRadius: 6, padding: 10 },
  auditTitle: { fontFamily: SANS, fontSize: 7.5, fontWeight: 700, color: C.brandDark, letterSpacing: 1.2, marginBottom: 6 },
  auditRow: { flexDirection: "row", paddingVertical: 4, borderTopWidth: 0.5, borderTopColor: "#edf0f2" },
  auditParty: { fontFamily: SANS, width: 62, fontSize: 7.5, fontWeight: 700, color: C.ink },
  auditText: { fontFamily: SANS, flex: 1, fontSize: 7, color: "#475569", lineHeight: 1.45 },

  footer: {
    position: "absolute",
    bottom: 26,
    left: 56,
    right: 56,
    borderTopWidth: 0.5,
    borderTopColor: C.line,
    paddingTop: 6,
    fontFamily: SANS,
    fontSize: 7,
    color: "#94a3b8",
    flexDirection: "row",
    justifyContent: "space-between",
  },
});

function brandName(b: Branding) {
  return b.business_name.trim() || b.full_name.trim() || "Freelancer";
}

function SigColumn({ label, name, sig }: { label: string; name: string; sig?: Signature }) {
  return (
    <View style={s.sigCol}>
      <Text style={s.sigLabel}>{label.toUpperCase()}</Text>
      <View style={s.sigArea}>
        {sig?.signature_image ? (
          <Image src={sig.signature_image} style={s.sigImage} />
        ) : sig ? (
          <Text style={s.sigTyped}>{sig.signer_name}</Text>
        ) : null}
      </View>
      <Text style={s.sigName}>{sig?.signer_name || name}</Text>
      <Text style={s.sigDate}>{sig ? `Signed ${formatDate(sig.signed_at)}` : "Date:"}</Text>
    </View>
  );
}

function ContractPdf({
  contract,
  signatures,
  branding,
}: {
  contract: Contract;
  signatures: Signature[];
  branding: Branding;
}) {
  const ref = contractRef(contract.id);
  const name = brandName(branding);
  const freelancerSig = signatures.find((x) => x.party === "freelancer");
  const clientSig = signatures.find((x) => x.party === "client");
  const contact = [branding.email, branding.phone, branding.website.replace(/^https?:\/\//, "")]
    .filter(Boolean)
    .join("   ·   ");
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
  const terms = [
    ["CLIENT", contract.client_name],
    ["PROJECT", contract.project_name],
    ["CONTRACT VALUE", formatMoney(contract.total_amount, contract.currency)],
    ["DEADLINE", contract.deadline ? formatDate(contract.deadline) : "-"],
  ];

  return (
    <Document title={`${contract.project_name} - Agreement ${ref}`} author={name} creator="Chuktipatra">
      <Page size="A4" style={s.page}>
        <View style={s.topBar} fixed />

        {/* Letterhead */}
        <View style={s.lhRow}>
          <View style={s.lhLeft}>
            {branding.logo ? (
              <Image src={branding.logo} style={s.logo} />
            ) : (
              <View style={s.mono}>
                <Text style={s.monoText}>{initials}</Text>
              </View>
            )}
            <View>
              <Text style={s.bizName}>{name}</Text>
              {branding.business_name.trim() && branding.full_name.trim() ? (
                <Text style={s.bizPerson}>{branding.full_name}</Text>
              ) : null}
              {contact ? <Text style={s.contact}>{contact}</Text> : null}
              {branding.address ? <Text style={s.contact}>{branding.address}</Text> : null}
            </View>
          </View>
          <View style={s.lhRight}>
            <Text style={s.lhLabel}>AGREEMENT</Text>
            <Text style={s.lhMeta}>Ref. {ref}</Text>
            <Text style={s.lhMeta}>{formatDate(contract.created_at)}</Text>
          </View>
        </View>
        <View style={s.ruleThick} />
        <View style={s.ruleThin} />

        {/* Body */}
        {toBlocks(contract.content).map((b, i) => {
          if (b.type === "title")
            return (
              <View key={i}>
                <Text style={s.title}>{b.text.toUpperCase()}</Text>
                <View style={s.ornament}>
                  <View style={s.ornLine} />
                  <View style={s.ornDiamond} />
                  <View style={s.ornLine} />
                </View>
                <View style={s.terms} wrap={false}>
                  {terms.map(([k, v], j) => (
                    <View key={k} style={j ? [s.term, s.termBorder] : s.term}>
                      <Text style={s.termKey}>{k}</Text>
                      <Text style={s.termVal}>{v}</Text>
                    </View>
                  ))}
                </View>
              </View>
            );
          if (b.type === "heading") {
            const m = /^(\d+)\.\s*(.*)$/.exec(b.text);
            return (
              <View key={i} style={s.heading} wrap={false} minPresenceAhead={40}>
                {m ? <Text style={s.headNum}>{m[1].padStart(2, "0")}</Text> : null}
                <Text style={s.headText}>{(m ? m[2] : b.text).toUpperCase()}</Text>
              </View>
            );
          }
          if (b.type === "item")
            return (
              <View key={i} style={s.item} wrap={false}>
                <View style={s.bullet} />
                <Text style={s.itemText}>{b.text}</Text>
              </View>
            );
          return (
            <Text key={i} style={s.paragraph}>
              {b.text}
            </Text>
          );
        })}

        {/* Execution */}
        <View style={s.exec} wrap={false}>
          {contract.status === "signed" ? (
            <View style={s.stamp}>
              <Text style={s.stampText}>EXECUTED</Text>
            </View>
          ) : null}
          <Text style={s.witness}>
            IN WITNESS WHEREOF, the parties have executed this Agreement as of the dates written below.
          </Text>
          <View style={s.sigRow}>
            <SigColumn label="For the Freelancer" name={branding.full_name} sig={freelancerSig} />
            <View style={s.sigGap} />
            <SigColumn label="For the Client" name={contract.client_name} sig={clientSig} />
          </View>
        </View>

        {/* Audit trail */}
        {signatures.length > 0 ? (
          <View style={s.audit} wrap={false}>
            <Text style={s.auditTitle}>ELECTRONIC SIGNATURE RECORD</Text>
            {[freelancerSig, clientSig]
              .filter((x): x is Signature => Boolean(x))
              .map((sig) => (
                <View key={sig.id} style={s.auditRow}>
                  <Text style={s.auditParty}>{sig.party === "client" ? "Client" : "Freelancer"}</Text>
                  <Text style={s.auditText}>
                    {sig.signer_name}
                    {sig.signer_email ? ` <${sig.signer_email}>` : ""} · {formatTimestamp(sig.signed_at)} · IP{" "}
                    {sig.ip_address ?? "unknown"}
                    {"\n"}SHA-256 {sig.content_hash.slice(0, 32)} {sig.content_hash.slice(32)}
                  </Text>
                </View>
              ))}
          </View>
        ) : null}

        <View style={s.footer} fixed>
          <Text>
            Ref. {ref} · {name}
          </Text>
          <Text render={({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`} />
        </View>
      </Page>
    </Document>
  );
}

export function renderContractPdf(contract: Contract, signatures: Signature[], branding: Branding) {
  if (contract.doc) {
    const freelancer = signatures.find((x) => x.party === "freelancer")?.signer_name || branding.full_name;
    return renderToBuffer(
      <DocPdf
        contract={contract}
        doc={contract.doc}
        signatures={signatures}
        names={{ left: freelancer, right: contract.client_name }}
        author={brandName(branding)}
      />,
    );
  }
  return renderToBuffer(<ContractPdf contract={contract} signatures={signatures} branding={branding} />);
}

/** Builds the HTTP response for a PDF download. */
export async function pdfResponse(contract: Contract, signatures: Signature[], branding: Branding) {
  const buffer = await renderContractPdf(contract, signatures, branding);
  const safeName = contract.project_name.replace(/[^\w\- ]+/g, "").trim().replace(/\s+/g, "-") || "contract";
  return new Response(new Uint8Array(buffer), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="agreement-${safeName}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
