export const sellerOrderStatusLabels = {
  new: 'Confirmed',
  processing: 'Preparing',
  ready_for_pickup: 'Ready for pickup',
  in_transit: 'Out for delivery',
  delivered: 'Delivered',
  completed: 'Completed',
  cancelled: 'Cancelled',
}

export const sellerOrderMethodLabels = {
  pickup: 'Self pickup',
  local_transport: 'Local transport',
  delivery: 'Seller-arranged delivery',
}

export const sellerOrderStages = ['new', 'processing', 'ready_for_pickup', 'in_transit', 'delivered', 'completed']
