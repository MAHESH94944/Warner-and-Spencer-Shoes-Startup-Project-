import { useMutation, useQuery } from "@apollo/client";
import React from "react";
import { useEffect } from "react";
import { useSelector } from "react-redux";
import { Link, useNavigate } from "react-router-dom";
import styled from "styled-components";
import MuiError from "../assets/mui/Alert";
import Loading from "../assets/mui/Loading";
import { Navbar, OrderSum } from "../components";
import CartItems from "../components/CartItems";

import { CREATE_ORDER } from "../graphql/Mutations/orderMutation";
import { GET_USER_CART } from "../graphql/Queries/cartQueries";
import { GET_USER_ORDER } from "../graphql/Queries/orderQueries";
import { GET_PRODUCTS } from "../graphql/Queries/productQueries";
import { mobile } from "../responsive";
import { validateShippingAddress } from "../utils/validators";

const OrderPage = () => {
  const { userInfo, isLoading } = useSelector((state) => state.user);
  const navigate = useNavigate();

  const API_BASE = process.env.REACT_APP_SERVER_URL || "http://localhost:5000";
  const { loading, data } = useQuery(GET_USER_CART, {
    variables: { userId: userInfo?.id },
  });
  const cartProducts = data?.getUserCart.cartProducts;

  const { address, city, country, postalCode, phoneNumber } =
    !isLoading && userInfo?.shippingAddress;
  // validateShippingAddress expects (address, city, phoneNumber, postalCode, country)
  const { errors } = validateShippingAddress(
    address,
    city,
    phoneNumber,
    postalCode,
    country
  );
  const errorsLength = Object.keys(errors).length;

  const [completeOrder, { loading: orderLoading, error: orderError }] =
    useMutation(CREATE_ORDER, {
      refetchQueries: [
        {
          query: GET_USER_CART,
          variables: { userId: userInfo?.id },
          awaitRefetchQueries: true,
        },
        {
          query: GET_PRODUCTS,
        },
        {
          query: GET_USER_ORDER,
        },
      ],
    });

  // We verify online payments via the server /api/razorpay/verify endpoint
  const [isProcessing, setIsProcessing] = React.useState(false);

  useEffect(() => {
    if (data?.getUserCart.cartProducts.length < 1) {
      navigate("/history");
    }
  }, [data?.getUserCart, navigate]);

  return (
    <div className="section-center">
      <Navbar />
      <Wrapper>
        {loading ? (
          <Loading />
        ) : orderLoading ? (
          <Loading />
        ) : orderError ? (
          <MuiError
            type="error"
            value={"Something went wrong, Please try again later.."}
          />
        ) : errorsLength > 0 ? (
          <ErrorContainer>
            <MuiError type="error">{errors.general}</MuiError>
            <Link className="shipping_link" to="/shipping">
              <Button>Go to profile</Button>
            </Link>
          </ErrorContainer>
        ) : (
          <LoadingContainer>
            <Container>
              <OrderInfo>
                <Title>SHIPPING</Title>
                <p>
                  Address: {address}, {city}, {postalCode}, {country}
                </p>
                <Title>ORDERS</Title>
                <CartContainer>
                  {cartProducts?.map((cartItem, index) => (
                    <CartItems key={index} orderPage {...cartItem} />
                  ))}
                </CartContainer>
              </OrderInfo>
            </Container>
            <OrderSummary>
              <OrderSum
                onClick={() => {}}
                cartProducts={cartProducts}
                orderPage
              />
              <PaymentOptions>
                <PaymentRow>
                  <label>
                    <input
                      type="radio"
                      name="payment"
                      value="cod"
                      defaultChecked
                    />{" "}
                    Cash on Delivery
                  </label>
                </PaymentRow>
                <PaymentRow>
                  <label>
                    <input type="radio" name="payment" value="online" /> Pay
                    Online
                  </label>
                </PaymentRow>
                <SmallNote>
                  Select payment method and click Complete Order.
                </SmallNote>
                <Button
                  onClick={async () => {
                    const checked = document.querySelector(
                      'input[name="payment"]:checked'
                    );
                    const method = checked ? checked.value : "cod";
                    try {
                      if (method === "cod") {
                        await completeOrder({
                          variables: { paymentMode: "cod" },
                        });
                        navigate("/history");
                        return;
                      }

                      // Online payment flow
                      const token = localStorage.getItem("jwtToken");
                      // compute price same as OrderSum
                      const originalPriceCalculated = cartProducts?.reduce(
                        (acc, val) => Number(acc) + Number(val.productPrice),
                        0
                      );
                      const deliveryTax = 10.0;
                      const salesTax = 5.0;
                      const totalPriceCalculated =
                        originalPriceCalculated + deliveryTax + salesTax;

                      const receipt = `rcpt_${userInfo?.id}_${Date.now()}`;
                      const createRes = await fetch(
                        `${API_BASE}/api/razorpay/create-order`,
                        {
                          method: "POST",
                          headers: {
                            "Content-Type": "application/json",
                            Authorization: token ? `Bearer ${token}` : "",
                          },
                          body: JSON.stringify({
                            amount: totalPriceCalculated,
                            receipt,
                          }),
                        }
                      );
                      const createJson = await createRes.json();
                      if (!createJson.success)
                        throw new Error(
                          createJson.error || "Failed to create order"
                        );
                      const rOrder = createJson.order;
                      const localOrderId = createJson.localOrderId;

                      // load Razorpay script
                      await new Promise((resolve, reject) => {
                        if (document.getElementById("razorpay-script"))
                          return resolve();
                        const script = document.createElement("script");
                        script.id = "razorpay-script";
                        script.src =
                          "https://checkout.razorpay.com/v1/checkout.js";
                        script.onload = resolve;
                        script.onerror = reject;
                        document.body.appendChild(script);
                      });

                      const keyRes = await fetch(
                        `${API_BASE}/api/razorpay-key`
                      );
                      const keyJson = await keyRes.json();
                      const key = keyJson.key;

                      const options = {
                        key,
                        amount: rOrder.amount,
                        currency: rOrder.currency,
                        name: "Warner & Spencer Shoes",
                        description: "Order payment",
                        order_id: rOrder.id,
                        handler: async function (response) {
                          try {
                            // verify with server and link to localOrderId
                            const verifyRes = await fetch(
                              `${API_BASE}/api/razorpay/verify`,
                              {
                                method: "POST",
                                headers: {
                                  "Content-Type": "application/json",
                                  Authorization: token ? `Bearer ${token}` : "",
                                },
                                body: JSON.stringify({
                                  razorpay_payment_id:
                                    response.razorpay_payment_id,
                                  razorpay_order_id: response.razorpay_order_id,
                                  razorpay_signature:
                                    response.razorpay_signature,
                                  localOrderId,
                                }),
                              }
                            );
                            const verifyJson = await verifyRes.json();
                            if (!verifyJson.success)
                              throw new Error(
                                verifyJson.error || "Verification failed"
                              );
                            navigate("/history");
                          } catch (err) {
                            console.error("Payment verification failed", err);
                          } finally {
                            setIsProcessing(false);
                          }
                        },
                        prefill: {
                          name: userInfo?.firstName || userInfo?.username,
                          email: userInfo?.email,
                        },
                        theme: { color: "#2b6cb0" },
                      };

                      const rzp = new window.Razorpay(options);
                      rzp.open();
                      // keep processing state until verify completes
                      setIsProcessing(true);
                    } catch (err) {
                      console.error("Checkout error", err);
                      setIsProcessing(false);
                    }
                  }}
                >
                  {isProcessing ? "Processing..." : "Complete Order"}
                </Button>
              </PaymentOptions>
            </OrderSummary>
          </LoadingContainer>
        )}
      </Wrapper>
    </div>
  );
};

export default OrderPage;

const Wrapper = styled.div`
  display: flex;
  flex-wrap: wrap;
  width: 100%;
  min-height: 80vh;
`;

const Container = styled.div`
  display: flex;
  flex-direction: column;
  flex: 1;
`;

const LoadingContainer = styled.div`
  display: flex;
  width: 100%;
  ${mobile({ display: "flex", flexDirection: "column" })}
`;

const OrderInfo = styled.div`
  margin-top: 1rem;
`;
const Title = styled.h1`
  letter-spacing: 1px;
  color: var(--clr-primary-2);
`;

const CartContainer = styled.div`
  display: flex;
  flex-direction: column;
  padding-right: 0.5rem;
  overflow-y: scroll;
  overflow-x: hidden;
  height: 50vh;
  margin-top: 1rem;
  &::-webkit-scrollbar-thumb {
    border-radius: 10px;
    background-color: rgba(0, 0, 0, 0.15);
  }
  &::-webkit-scrollbar {
    width: 2px;
  }
  ${mobile({
    margin: "0 auto",
    padding: "0",
  })}
`;

const OrderSummary = styled.div`
  display: flex;
  width: 50%;
  align-items: center;
  padding: 6rem;
  flex-direction: column;
  ${mobile({
    display: "flex",
    padding: "0",
    justifyContent: "center",
    width: "100%",
  })}
`;
const ErrorContainer = styled.div`
  display: flex;
  flex-direction: column;
  .shipping_link {
    padding: 1rem;
  }
`;

const Button = styled.button`
  background-color: var(--clr-mocha-3);
  color: white;
  border-radius: 5px;
  padding: 0.375rem 0.75rem;
  text-transform: uppercase;
  letter-spacing: 1.5px;
  font-size: 14px;
  transition: all 0.3s;
  border: 1px solid black;
  cursor: pointer;
  &:hover {
    background-color: var(--clr-mocha-2);
  }
`;

const PaymentOptions = styled.div`
  width: 100%;
  margin-top: 1rem;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
`;
const PaymentRow = styled.div`
  display: flex;
  align-items: center;
  gap: 0.5rem;
  label {
    cursor: pointer;
  }
`;
const SmallNote = styled.p`
  color: #6b7280;
  font-size: 13px;
`;
