import {
  Document,
  Image,
  Page,
  StyleSheet,
  Text,
  View,
  renderToBuffer,
} from "@react-pdf/renderer"

import {
  getPageIllustrationAltText,
  resolvePageIllustration,
} from "@/modules/book/illustration-selection"
import { getPageIllustrationDataUri } from "@/modules/book/illustration"
import { getBookletPageOrder, type BookletPage } from "@/lib/booklet"
import type { BookSnapshot, Page as BookPage } from "@/modules/book/types"
import type { Illustration } from "@/modules/generation/types"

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
    padding: 20,
    borderRightWidth: 1,
    borderRightColor: "#d6d1c4",
    borderRightStyle: "solid",
    flexDirection: "column",
  },
  pageNumber: {
    fontSize: 9,
    color: "#6b6b6b",
    marginBottom: 8,
  },
  title: {
    fontSize: 20,
    fontWeight: 700,
    marginBottom: 10,
    color: "#1f2937",
  },
  body: {
    fontSize: 12.5,
    lineHeight: 1.45,
    color: "#27303f",
  },
  illustration: {
    width: "100%",
    height: 180,
    borderRadius: 12,
    marginBottom: 12,
    backgroundColor: "#f4efe6",
    borderWidth: 1,
    borderColor: "#d6d1c4",
    borderStyle: "solid",
    objectFit: "cover",
  },
  illustrationPlaceholder: {
    width: "100%",
    height: 180,
    borderRadius: 12,
    marginBottom: 12,
    backgroundColor: "#f4efe6",
    borderWidth: 1,
    borderColor: "#d6d1c4",
    borderStyle: "solid",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  illustrationPlaceholderText: {
    fontSize: 11,
    color: "#5b6470",
    textAlign: "center",
  },
  content: {
    flexGrow: 1,
    justifyContent: "flex-start",
  },
  footer: {
    marginTop: 8,
    fontSize: 9,
    color: "#7c7c7c",
  },
})

function StorySheet({
  page,
  bookPage,
  side,
  illustrations,
}: {
  page: BookletPage
  bookPage?: BookPage
  side: "left" | "right"
  illustrations: Illustration[]
}) {
  const sheetStyle = side === "right" ? { ...styles.sheet, borderRightWidth: 0 } : styles.sheet

  if (page.isBlank) {
    return <View style={styles.sheet} />
  }

  const resolvedIllustration = bookPage ? resolvePageIllustration(bookPage, illustrations) : undefined
  const illustrationSrc = getPageIllustrationDataUri(resolvedIllustration)
  const illustrationAlt = getPageIllustrationAltText(
    { order: page.order, title: page.title },
    resolvedIllustration,
  )

  return (
    <View style={sheetStyle}>
      <Text style={styles.pageNumber}>Page {page.order}</Text>
      <View style={styles.content}>
        {illustrationSrc ? (
          <Image src={illustrationSrc} style={styles.illustration} />
        ) : (
          <View style={styles.illustrationPlaceholder}>
            <Text style={styles.illustrationPlaceholderText}>{illustrationAlt}</Text>
          </View>
        )}
        <Text style={styles.title}>{page.title}</Text>
        <Text style={styles.body}>{page.text}</Text>
      </View>
      <Text style={styles.footer}>Page {page.order}</Text>
    </View>
  )
}

export function BookPdfDocument({
  snapshot,
  illustrations = [],
}: {
  snapshot: BookSnapshot
  illustrations?: Illustration[]
}) {
  const spreads = getBookletPageOrder(snapshot.pages)
  const pagesById = new Map(snapshot.pages.map((page) => [page.id, page]))
  return (
    <Document title={snapshot.book.title} author="Decodable Gen">
      {spreads.map((spread, index) => (
        <Page key={`${spread.left.id}-${spread.right.id}-${index}`} size={[spreadWidth, trimHeight]} orientation="landscape" style={styles.spread}>
          <StorySheet
            page={spread.left}
            bookPage={pagesById.get(spread.left.id)}
            side="left"
            illustrations={illustrations}
          />
          <StorySheet
            page={spread.right}
            bookPage={pagesById.get(spread.right.id)}
            side="right"
            illustrations={illustrations}
          />
        </Page>
      ))}
    </Document>
  )
}

export async function renderBookPdfBuffer(snapshot: BookSnapshot, illustrations: Illustration[] = []) {
  return renderToBuffer(<BookPdfDocument snapshot={snapshot} illustrations={illustrations} />)
}
