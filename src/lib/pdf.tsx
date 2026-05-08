import {
  Document,
  Page,
  StyleSheet,
  Text,
  View,
  renderToBuffer,
} from "@react-pdf/renderer"

import { getBookletPageOrder, type BookletPage } from "@/lib/booklet"
import type { BookSnapshot } from "@/modules/book/types"

const trimWidth = 288
const trimHeight = 432
const spreadWidth = trimWidth * 2

const styles = StyleSheet.create({
  spread: {
    flexDirection: "row",
    width: spreadWidth,
    height: trimHeight,
    backgroundColor: "#fffdf8",
  },
  sheet: {
    width: trimWidth,
    height: trimHeight,
    padding: 24,
    borderRightWidth: 1,
    borderRightColor: "#d6d1c4",
    borderRightStyle: "solid",
  },
  pageNumber: {
    fontSize: 10,
    color: "#6b6b6b",
    marginBottom: 10,
  },
  title: {
    fontSize: 24,
    fontWeight: 700,
    marginBottom: 12,
    color: "#1f2937",
  },
  body: {
    fontSize: 14,
    lineHeight: 1.5,
    color: "#27303f",
  },
  footer: {
    position: "absolute",
    bottom: 18,
    left: 24,
    right: 24,
    fontSize: 9,
    color: "#7c7c7c",
  },
  chapterBar: {
    height: 8,
    backgroundColor: "#e2d6b8",
    marginBottom: 20,
  },
  blank: {
    flex: 1,
    backgroundColor: "#fffdf8",
  },
})

function StorySheet({
  page,
  side,
}: {
  page: BookletPage
  side: "left" | "right"
}) {
  const sheetStyle = side === "right" ? { ...styles.sheet, borderRightWidth: 0 } : styles.sheet

  if (page.isBlank) {
    return <View style={styles.sheet} />
  }

  return (
    <View style={sheetStyle}>
      <View style={styles.chapterBar} />
      <Text style={styles.pageNumber}>
        Page {page.order} · {page.chapterId}
      </Text>
      <Text style={styles.title}>{page.title}</Text>
      <Text style={styles.body}>{page.text}</Text>
      <Text style={styles.footer}>
        {page.order} · {page.chapterId}
      </Text>
    </View>
  )
}

export function BookPdfDocument({ snapshot }: { snapshot: BookSnapshot }) {
  const spreads = getBookletPageOrder(snapshot.pages)
  return (
    <Document title={snapshot.book.title} author="Decodable Gen">
      {spreads.map((spread, index) => (
        <Page key={`${spread.left.id}-${spread.right.id}-${index}`} size={[spreadWidth, trimHeight]} orientation="landscape" style={styles.spread}>
          <StorySheet page={spread.left} side="left" />
          <StorySheet page={spread.right} side="right" />
        </Page>
      ))}
    </Document>
  )
}

export async function renderBookPdfBuffer(snapshot: BookSnapshot) {
  return renderToBuffer(<BookPdfDocument snapshot={snapshot} />)
}
