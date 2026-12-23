export const enquiryStatusLabels = {
  pending: 'Pending',
  responded: 'Responded',
  accepted: 'Accepted',
  rejected: 'Rejected',
  cancelled: 'Cancelled',
  closed: 'Closed',
}

export const formatEnquiryDate = (value, includeTime = false) => {
  if (!value || !Number.isFinite(new Date(value).getTime())) return 'Date unavailable'
  return new Intl.DateTimeFormat('en-IN', includeTime
    ? { dateStyle: 'medium', timeStyle: 'short' }
    : { dateStyle: 'medium' }).format(new Date(value))
}
