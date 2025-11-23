import { gql } from "@apollo/client";

const GET_ALL_ORDERS = gql`
  query {
    getAllOrders {
      id
      purchasedBy
      datePurchased
      status
      payment {
        mode
        status
      }
      orderProducts {
        productId
        productPrice
        size
      }
      createdAt
      updatedAt
    }
  }
`;

const UPDATE_ORDER_STATUS = gql`
  mutation ($orderId: ID!, $status: String!) {
    updateOrderStatus(orderId: $orderId, status: $status) {
      id
      status
    }
  }
`;

export { GET_ALL_ORDERS, UPDATE_ORDER_STATUS };
