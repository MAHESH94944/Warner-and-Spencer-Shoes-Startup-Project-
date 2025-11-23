import React from "react";
import { Outlet, NavLink } from "react-router-dom";
import { Navbar, LeftSidebar } from "../../components";
import styled from "styled-components";

const AdminLayout = ({ admin }) => {
  return (
    <>
      <div className="section-center">
        <Navbar />
        <Main>
          <LeftSidebar admin />
          <ContentArea>
            <Header>
              <HeaderLeft>
                <h1>Warner & Spencer — Admin</h1>
                <p className="subtitle">
                  Manage products, orders and inventory
                </p>
              </HeaderLeft>
              <HeaderRight>
                <Search placeholder="Search orders, products or users..." />
                <NavLink to="/new-item" style={{ textDecoration: "none" }}>
                  <PrimaryButton>Add New Item</PrimaryButton>
                </NavLink>
              </HeaderRight>
            </Header>
            <Outlet />
          </ContentArea>
        </Main>
      </div>
    </>
  );
};

export default AdminLayout;

const Main = styled.div`
  display: flex;
  gap: 2rem;
  align-items: flex-start;
  padding: 1rem 0;
`;

const ContentArea = styled.div`
  flex: 1;
  min-height: 75vh;
  background: linear-gradient(180deg, #fff 0%, #fbfbfc 100%);
  padding: 1.25rem;
  border-radius: 10px;
  box-shadow: 0 6px 18px rgba(29, 35, 47, 0.06);
`;

const Header = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 1rem;
`;

const HeaderLeft = styled.div`
  h1 {
    margin: 0;
    font-size: 20px;
    color: var(--clr-primary-2);
  }
  .subtitle {
    margin: 4px 0 0 0;
    color: #6b7280;
    font-size: 13px;
  }
`;

const HeaderRight = styled.div`
  display: flex;
  gap: 10px;
  align-items: center;
`;

const Search = styled.input`
  padding: 8px 12px;
  border-radius: 8px;
  border: 1px solid #e6e9ee;
  min-width: 260px;
  outline: none;
`;

const PrimaryButton = styled.button`
  background: var(--clr-primary);
  color: #fff;
  border: none;
  padding: 8px 12px;
  border-radius: 8px;
  cursor: pointer;
  transition: transform 0.12s ease;
  &:hover {
    transform: translateY(-1px);
  }
`;
