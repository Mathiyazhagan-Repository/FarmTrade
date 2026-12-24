export const enquiryStatusLabels = {
  pending: 'Pending',
  responded: 'Responded',
  accepted: 'Accepted',
  awaiting_payment: 'Awaiting payment',
  confirmed: 'Confirmed',
  completed: 'Completed',
  rejected: 'Rejected',
  cancelled: 'Cancelled',
  closed: 'Closed',
}

const dateFormatter = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium' })
const dateTimeFormatter = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' })

export const formatEnquiryDate = (value, includeTime = false) => {
  if (!value || !Number.isFinite(new Date(value).getTime())) return 'Date unavailable'
  return (includeTime ? dateTimeFormatter : dateFormatter).format(new Date(value))
}
