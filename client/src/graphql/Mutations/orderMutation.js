import { gql } from "@apollo/client";

const CREATE_ORDER = gql`
  mutation CreateOrder($paymentMode: String) {
    createOrder(paymentMode: $paymentMode) {
      purchasedBy
      datePurchased
      orderProducts {
        productId
        size
        productPrice
      }
      payment {
        mode
        status
      }
    }
  }
`;

const CREATE_ORDER_WITH_PAYMENT = gql`
  mutation CreateOrderWithPayment(
    $razorpayOrderId: String!
    $razorpayPaymentId: String!
    $razorpaySignature: String!
  ) {
    createOrderWithPayment(
      razorpayOrderId: $razorpayOrderId
      razorpayPaymentId: $razorpayPaymentId
      razorpaySignature: $razorpaySignature
    ) {
      id
      purchasedBy
      datePurchased
      orderProducts {
        productId
        size
        productPrice
      }
      payment {
        mode
        status
        razorpayOrderId
        razorpayPaymentId
      }
    }
  }
`;

export { CREATE_ORDER, CREATE_ORDER_WITH_PAYMENT };
