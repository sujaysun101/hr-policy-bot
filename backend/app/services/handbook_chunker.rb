# Splits a handbook document into retrievable chunks on paragraph
# boundaries. A paragraph longer than MAX_CHARS is hard-split so no chunk
# is unbounded. Positions are stable: chunk N of a document never changes
# unless the document body changes.
class HandbookChunker
  MAX_CHARS = 1200

  def self.call(document)
    new(document).call
  end

  def initialize(document)
    @document = document
  end

  def call
    pieces = @document.body.split(/\n\s*\n/).map(&:strip).reject(&:empty?)
    pieces = pieces.flat_map { |piece| hard_split(piece) }
    @document.chunks.delete_all
    pieces.each_with_index.map do |content, index|
      HandbookChunk.create!(
        document: @document, company: @document.company,
        position: index + 1, content: content
      )
    end
  end

  private

  def hard_split(piece)
    return [ piece ] if piece.length <= MAX_CHARS

    piece.scan(/.{1,#{MAX_CHARS}}(?=\s|$)|.{1,#{MAX_CHARS}}/m).map(&:strip).reject(&:empty?)
  end
end
