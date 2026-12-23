import { picturePreview } from '../api/user'
import { pictureId } from './image.mjs'

// Only the owner's unpublished or offline items need authenticated previews.
export function loadOwnerPictures(row, limit = 9) {
  if (!row?.imageList?.length || (row.auditStatus === 1 && row.status !== 3)) return
  row.imageList.slice(0, limit).forEach((url, index) => {
    const id = pictureId(url)
    if (!id) return
    picturePreview(id).then(src => {
      if (row.imageList[index] === url) row.imageList[index] = src
    }).catch(() => { /* Keep the public URL if moderation changed while loading. */ })
  })
}
