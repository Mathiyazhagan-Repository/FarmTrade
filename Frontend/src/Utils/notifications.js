const formatNotificationTime = (date) => {
  const timestamp = new Date(date)
  if (Number.isNaN(timestamp.getTime())) return 'Date unavailable'
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(timestamp)
}

export default formatNotificationTime
