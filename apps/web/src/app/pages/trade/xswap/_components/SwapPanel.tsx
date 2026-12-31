import React, { useCallback, useMemo } from 'react';

import { Currency, Percent } from '@balancednetwork/sdk-core';
import { Trans } from '@lingui/macro';
import { Box, Flex } from 'rebass/styled-components';
import styled from 'styled-components';

import { AutoColumn } from '@/app/components/Column';
import CurrencyInputPanel from '@/app/components/CurrencyInputPanel';
import { Link } from '@/app/components/Link';
import { BrightPanel } from '@/app/components/Panel';
import { CurrencySelectionType } from '@/app/components/SearchModal/CurrencySearch';
import SolanaAccountExistenceWarning from '@/app/components/SolanaAccountExistenceWarning';
import StellarSponsorshipModal from '@/app/components/StellarSponsorshipModal';
import StellarTrustlineModal from '@/app/components/StellarTrustlineModal';
import { Typography } from '@/app/theme';
import FlipIcon from '@/assets/icons/flip.svg';
import { NETWORK_ID } from '@/constants/config';
import useManualAddresses from '@/hooks/useManualAddresses';
import { useSignedInWallets } from '@/hooks/useWallets';
import { useRatesWithOracle } from '@/queries/reward';
import { useDerivedTradeInfo, useInitialSwapLoad, useSwapActionHandlers, useSwapState } from '@/store/swap/hooks';
import { Field } from '@/store/swap/reducer';
import { maxAmountSpend } from '@/utils';
import { formatBalance, formatSymbol } from '@/utils/formatter';
import { XChainId } from '@balancednetwork/sdk-core';
import { getXChainType, useXAccount } from '@balancednetwork/xwagmi';
import OrderCommitButton from './OrderCommitButton';
import OrderInfo from './OrderInfo';

export default function SwapPanel() {
  useInitialSwapLoad();

  const {
    currencyBalances,
    currencies,
    insufficientInput,
    percents,
    sourceAddress,
    direction,
    formattedAmounts,
    stellarValidation,
    stellarTrustlineValidation,
    parsedAmounts,
  } = useDerivedTradeInfo();

  const signedInWallets = useSignedInWallets();
  const { recipient, independentField } = useSwapState();
  const isRecipientCustom = recipient !== null && !signedInWallets.some(wallet => wallet.address === recipient);
  const showFundingOptions =
    import.meta.env.VITE_BITPONT_FUNDING === 'true' &&
    NETWORK_ID === 1 &&
    sourceAddress &&
    recipient &&
    !isRecipientCustom &&
    insufficientInput &&
    (direction.to !== 'stellar' || (stellarValidation?.ok && stellarTrustlineValidation?.ok)) &&
    direction.from === '0xa4b1.arbitrum' &&
    currencies[Field.INPUT]?.address.toLowerCase() === '0xaf88d065e77c8cc2239327c5edb3a432268e5831';

  const { onUserInput, onCurrencySelection, onSwitchTokens, onPercentSelection, onChangeRecipient, onChainSelection } =
    useSwapActionHandlers();

  const handleInputChainSelection = useCallback(
    (xChainId: XChainId) => {
      onChainSelection(Field.INPUT, xChainId);
    },
    [onChainSelection],
  );

  const handleOutputChainSelection = useCallback(
    (xChainId: XChainId) => {
      onChainSelection(Field.OUTPUT, xChainId);
    },
    [onChainSelection],
  );

  const outputAccount = useXAccount(getXChainType(direction.to));

  const { manualAddresses, setManualAddress } = useManualAddresses();

  React.useEffect(() => {
    if (manualAddresses[direction.to]) {
      onChangeRecipient(manualAddresses[direction.to] ?? null);
    } else if (outputAccount.address) {
      onChangeRecipient(outputAccount.address);
    } else {
      onChangeRecipient(null);
    }
  }, [onChangeRecipient, outputAccount.address, manualAddresses[direction.to], direction.to]);

  const handleInputType = useCallback(
    (value: string) => {
      onUserInput(Field.INPUT, value);
    },
    [onUserInput],
  );

  const handleOutputType = useCallback(
    (value: string) => {
      onUserInput(Field.OUTPUT, value);
    },
    [onUserInput],
  );

  const handleInputSelect = useCallback(
    (inputCurrency: Currency) => {
      onCurrencySelection(Field.INPUT, inputCurrency);
    },
    [onCurrencySelection],
  );

  const handleOutputSelect = useCallback(
    (outputCurrency: Currency) => {
      onCurrencySelection(Field.OUTPUT, outputCurrency);
    },
    [onCurrencySelection],
  );

  const maxInputAmount = useMemo(() => maxAmountSpend(currencyBalances[Field.INPUT]), [currencyBalances]);

  const handleInputPercentSelect = useCallback(
    (percent: number) => {
      maxInputAmount &&
        onPercentSelection(Field.INPUT, percent, maxInputAmount.multiply(new Percent(percent, 100)).toFixed());
    },
    [onPercentSelection, maxInputAmount],
  );

  const rates = useRatesWithOracle();

  const swapInputValue = useMemo(() => {
    return formattedAmounts[Field.INPUT];
  }, [formattedAmounts]);

  const swapOutputValue = useMemo(() => {
    return formattedAmounts[Field.OUTPUT];
  }, [formattedAmounts]);

  const dependentField = independentField === Field.INPUT ? Field.OUTPUT : Field.INPUT;
  const dependentFieldValue = useMemo(() => {
    if (dependentField === Field.OUTPUT) {
      return swapOutputValue ?? '';
    }
    return swapInputValue ?? '';
  }, [dependentField, swapInputValue, swapOutputValue]);

  const handleSwitchTokens = useCallback(() => {
    onSwitchTokens(dependentFieldValue);
  }, [onSwitchTokens, dependentFieldValue]);

  const showSolanaWarning = useMemo(() => {
    return (
      direction.to === 'solana' &&
      currencies[Field.OUTPUT]?.symbol !== 'SOL' &&
      !currencyBalances[Field.OUTPUT]?.greaterThan(0)
    );
  }, [direction.to, currencyBalances[Field.OUTPUT], currencies[Field.OUTPUT]]);

  return (
    <>
      <BrightPanel bg="bg3" p={[3, 7]} flexDirection="column" alignItems="stretch" flex={1}>
        <AutoColumn gap="md">
          <Flex alignItems="center" justifyContent="space-between">
            <Typography variant="h2">
              <Trans>Swap</Trans>
            </Typography>
            {sourceAddress && currencyBalances[Field.INPUT] ? (
              <Typography as="div" hidden={!sourceAddress}>
                <Trans>Wallet:</Trans>{' '}
                {`${formatBalance(
                  currencyBalances[Field.INPUT]?.toFixed(),
                  rates?.[currencyBalances[Field.INPUT]?.currency.symbol.replace('(old)', '')]?.toFixed(),
                )} ${currencies[Field.INPUT]?.symbol}`}
              </Typography>
            ) : null}
          </Flex>

          <Flex>
            <CurrencyInputPanel
              value={swapInputValue ?? ''}
              currency={currencies[Field.INPUT]}
              onUserInput={handleInputType}
              onCurrencySelect={handleInputSelect}
              onPercentSelect={signedInWallets.length > 0 ? handleInputPercentSelect : undefined}
              percent={percents[Field.INPUT]}
              xChainId={direction.from}
              onChainSelect={handleInputChainSelection}
              showCrossChainOptions={true}
              currencySelectionType={CurrencySelectionType.SODAX_TRADE_IN}
            />
          </Flex>

          <Flex alignItems="center" justifyContent="center" my={-1}>
            <FlipButton onClick={handleSwitchTokens}>
              <FlipIcon width={25} height={17} />
            </FlipButton>
          </Flex>

          <Flex alignItems="center" justifyContent="space-between">
            <Typography variant="h2">
              <Trans>For</Trans>
            </Typography>
            <Typography as="div" hidden={!recipient}>
              {recipient && (
                <>
                  <Trans>Wallet:</Trans>{' '}
                  {isRecipientCustom ? (
                    <Trans>Custom</Trans>
                  ) : (
                    `${
                      currencyBalances[Field.OUTPUT]
                        ? formatBalance(
                            currencyBalances[Field.OUTPUT]?.toFixed(),
                            rates?.[currencyBalances[Field.OUTPUT]?.currency.symbol.replace('(old)', '')]?.toFixed(),
                          )
                        : '0.00'
                    } ${formatSymbol(currencies[Field.OUTPUT]?.symbol)}`
                  )}
                </>
              )}
            </Typography>
          </Flex>

          <Flex>
            <CurrencyInputPanel
              value={swapOutputValue ?? ''}
              currency={currencies[Field.OUTPUT]}
              onUserInput={handleOutputType}
              onCurrencySelect={handleOutputSelect}
              xChainId={direction.to}
              onChainSelect={handleOutputChainSelection}
              showCrossChainOptions={true}
              addressEditable
              setManualAddress={setManualAddress}
              showWarning={false}
              currencySelectionType={CurrencySelectionType.SODAX_TRADE_OUT}
              disabled={true}
            />
          </Flex>
        </AutoColumn>

        <AutoColumn gap="5px" mt={5}>
          <OrderInfo />
          <Flex justifyContent="center" mt={4}>
            <OrderCommitButton
              recipient={recipient}
              stellarValidation={stellarValidation}
              stellarTrustlineValidation={stellarTrustlineValidation}
              showSolanaWarning={showSolanaWarning}
            />
          </Flex>

          {showFundingOptions && (
            <Box mt={2} sx={{ textAlign: 'center' }}>
              <details>
                <summary>
                  <Trans>Get USDC on Arbitrum</Trans>
                </summary>
                <Typography mt={2}>
                  <Trans>
                    Bitpont opens in a new tab and may earn a fee. Check the receiving wallet, minimum output and gas
                    costs there. Return here for a new quote after your balance updates.
                  </Trans>
                </Typography>
                <AutoColumn gap="8px" mt={2}>
                  <Link
                    href="https://www.bitpont.com/swap/arbitrum/eth/usdc/#swap-workspace"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <Trans>Swap ETH for USDC on Arbitrum ↗</Trans>
                  </Link>
                  <Link
                    href="https://www.bitpont.com/bridge/polygon/usdc/arbitrum/usdc/#bridgeTicket"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <Trans>Bridge USDC from Polygon ↗</Trans>
                  </Link>
                  <Link
                    href="https://www.bitpont.com/bridge/base/usdc/arbitrum/usdc/#bridgeTicket"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <Trans>Bridge Base USDC ↗</Trans>
                  </Link>
                  <Link
                    href="https://www.bitpont.com/bridge/solana/usdc/arbitrum/usdc/#bridgeTicket"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <Trans>Bridge Solana USDC ↗</Trans>
                  </Link>
                  <Link
                    href="https://www.bitpont.com/bridge/evm-56/usdc/arbitrum/usdc/#bridgeTicket"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <Trans>Bridge Binance-Peg USDC on BNB Smart Chain ↗</Trans>
                  </Link>
                  <Link
                    href="https://www.bitpont.com/bridge/ethereum/usdc/arbitrum/usdc/#bridgeTicket"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <Trans>Bridge Ethereum USDC ↗</Trans>
                  </Link>
                  <Link
                    href="https://www.bitpont.com/bridge/optimism/usdc/arbitrum/usdc/#bridgeTicket"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <Trans>Bridge Optimism USDC ↗</Trans>
                  </Link>
                  <Link
                    href="https://www.bitpont.com/bridge/avalanche/usdc/arbitrum/usdc/#bridgeTicket"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <Trans>Bridge Avalanche USDC ↗</Trans>
                  </Link>
                  <Link
                    href="https://www.bitpont.com/bridge/evm-57073/usdc/arbitrum/usdc/#bridgeTicket"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <Trans>Bridge Ink USDC ↗</Trans>
                  </Link>
                  <Link
                    href="https://www.bitpont.com/bridge/evm-56/usdt/arbitrum/usdc/#bridgeTicket"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <Trans>Bridge Binance-Peg USDT on BNB Smart Chain ↗</Trans>
                  </Link>
                  <Link
                    href="https://www.bitpont.com/bridge/evm-56/bnb/arbitrum/usdc/#bridgeTicket"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <Trans>Bridge BNB on BNB Smart Chain ↗</Trans>
                  </Link>
                </AutoColumn>
              </details>
            </Box>
          )}

          {stellarValidation?.ok === false && stellarValidation.error && recipient && (
            <Flex alignItems="center" justifyContent="center" mt={2} flexDirection="column">
              <StellarSponsorshipModal text={'Activate your Stellar wallet.'} address={recipient} />
            </Flex>
          )}

          {stellarTrustlineValidation?.ok === false && stellarTrustlineValidation.error && recipient && (
            <Flex alignItems="center" justifyContent="center" mt={2} flexDirection="column">
              <StellarTrustlineModal
                currency={currencies[Field.OUTPUT]}
                text={`Activate ${currencies[Field.OUTPUT]?.symbol} for your Stellar wallet.`}
                address={recipient}
              />
            </Flex>
          )}

          <SolanaAccountExistenceWarning
            destinationChainId={direction.to}
            currencyAmount={parsedAmounts[Field.OUTPUT]}
            recipient={recipient ?? ''}
            onActivate={() => {
              handleOutputType('0.002');
            }}
          />
        </AutoColumn>
      </BrightPanel>
    </>
  );
}

export const FlipButton = styled(Box)`
  cursor: pointer;
`;
