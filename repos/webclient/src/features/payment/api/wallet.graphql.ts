import { gql } from "@apollo/client";

export const CREDIT_CARDS = gql`
  query CreditCards {
    creditCards {
      defaultCardId
      creditCards {
        id
        cardId
        cardToken
        first4Digits
        last4Digits
        cardBrand
        expirationMonth
        expirationYear
        holderName
        authenticated
      }
    }
  }
`;

export const DEFAULT_CREDIT_CARD = gql`
  query DefaultCreditCard {
    defaultCreditCard {
      id
      cardId
      cardToken
      first4Digits
      last4Digits
      cardBrand
      expirationMonth
      expirationYear
      holderName
      authenticated
    }
  }
`;

export const CARD_TOKENIZATION_SESSION = gql`
  query CardTokenizationSession {
    cardTokenizationSession {
      accessToken
      expiresInSeconds
      tokenizeUrl
    }
  }
`;

export const WALLET_INFO = gql`
  query WalletInfo {
    walletInfo {
      balanceInCents
      defaultPaymentMethod
    }
  }
`;

export const ADD_CREDIT_CARD = gql`
  mutation AddCreditCard($input: AddCreditCardInput!) {
    addCreditCard(input: $input) {
      id
      cardId
      cardToken
      first4Digits
      last4Digits
      cardBrand
      expirationMonth
      expirationYear
      holderName
      authenticated
    }
  }
`;

export const SET_DEFAULT_PAYMENT_METHOD = gql`
  mutation SetDefaultPaymentMethod($input: SetDefaultPaymentMethodInput!) {
    setDefaultPaymentMethod(input: $input) {
      paymentMethod
      defaultCardId
    }
  }
`;

export const AUTHENTICATE_CARD = gql`
  mutation AuthenticateCard($input: AuthenticateCardInput!) {
    authenticateCard(input: $input) {
      id
      cardId
      cardToken
      first4Digits
      last4Digits
      cardBrand
      expirationMonth
      expirationYear
      holderName
      authenticated
    }
  }
`;
