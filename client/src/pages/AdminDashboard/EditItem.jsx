import { useLazyQuery } from "@apollo/client";
import React from "react";
import styled from "styled-components";
import MuiError from "../../assets/mui/Alert";
import { FormRow } from "../../components";
import {
  GET_PRODUCT_BY_ID,
  GET_PRODUCTS_BY_TITLE,
} from "../../graphql/Queries/productQueries";
import Loading from "../../assets/mui/Loading";
import { EditItemForm } from "../AdminDashboard";
import { useForm } from "../../utils/customHooks";

const EditItem = () => {
  const initialState = {
    product: "",
    errors: "",
    productId: "",
    searchBy: "id",
  };

  const { onChange, onSubmit, values } = useForm(
    getProductFunction,
    initialState
  );

  const [getProductById, { loading, error }] = useLazyQuery(GET_PRODUCT_BY_ID, {
    onCompleted({ getProductById }) {
      values.product = getProductById;
      values.errors = "";
    },
  });
  const [getProductsByTitle] = useLazyQuery(GET_PRODUCTS_BY_TITLE, {
    onCompleted({ getProductsByTitle }) {
      // if single result, open edit form directly
      if (getProductsByTitle && getProductsByTitle.length === 1) {
        getProductById({ variables: { productId: getProductsByTitle[0].id } });
      } else if (getProductsByTitle && getProductsByTitle.length > 1) {
        // show selection list: store temporarily in values.product
        values.product = { results: getProductsByTitle };
      }
    },
  });

  function getProductFunction() {
    if (values.searchBy === "id") {
      getProductById({ variables: { productId: values.productId } });
    } else {
      // search by title/model/brand
      getProductsByTitle({ variables: { searchQuery: values.productId } });
    }
  }

  return (
    <>
      {values.product ? (
        // if product.results present, show selectable list
        values.product.results ? (
          <Wrapper>
            <h3>Select product to edit</h3>
            {values.product.results.map((p) => (
              <div key={p.id}>
                <button
                  onClick={() =>
                    getProductById({ variables: { productId: p.id } })
                  }
                >
                  {p.title} ({p.id})
                </button>
              </div>
            ))}
          </Wrapper>
        ) : (
          <EditItemForm product={values.product} />
        )
      ) : (
        <Wrapper>
          {loading ? (
            <Loading />
          ) : (
            <Form onSubmit={onSubmit}>
              <Title>
                {values.searchBy === "id"
                  ? "Please type the ID of the item"
                  : "Search by title, model or brand"}
              </Title>
              <div>
                <label>
                  Search by:&nbsp;
                  <select
                    name="searchBy"
                    value={values.searchBy}
                    onChange={onChange}
                  >
                    <option value="id">ID</option>
                    <option value="title">Title / Model / Brand</option>
                  </select>
                </label>
              </div>
              <FormRow
                name="productId"
                type="text"
                value={values.productId}
                onChange={onChange}
              />
              <Button type="submit">Search</Button>
              {values.errors ? (
                <MuiError type="error">{values.errors}</MuiError>
              ) : error ? (
                <MuiError type="error">{error.message}</MuiError>
              ) : (
                ""
              )}
            </Form>
          )}
        </Wrapper>
      )}
    </>
  );
};

export default EditItem;

const Wrapper = styled.div`
  display: flex;
  width: 80%;
  margin: 2rem 3rem;
`;

const Form = styled.form``;
const Title = styled.h2``;
const Button = styled.button`
  color: white;
  cursor: pointer;
  font-weight: 500;
  letter-spacing: 1px;
  margin-top: 1rem;
  background-color: var(--clr-primary);
  border-radius: 12px;
  padding: 6px;
  transition: all 0.3s;
  width: 50%;
  &:hover {
    background-color: var(--clr-primary-2);
  }
`;
