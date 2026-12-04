import React, { useState } from 'react';
import {
  Box,
  Flex,
  Text,
  Heading,
  Button,
  Input,
  Stack,
  SimpleGrid,
  NativeSelect
} from '@chakra-ui/react';
import {
  Calculator,
  X,
  Layers,
  Grid,
  Ruler,
  Shovel,
  RotateCcw,
  Copy,
  Check
} from 'lucide-react';
import { HelpTip } from './InfoTooltip';

interface QSCalculatorModalProps {
  isOpen: boolean;
  onClose: () => void;
  currency?: string;
}

type CalcTab = 'concrete' | 'blockwork' | 'rebar' | 'excavation';

const CONCRETE_MIXES: Record<
  string,
  { label: string; cement: number; sand: number; granite: number; grade: string }
> = {
  '1:1:2': { label: '1 : 1 : 2 (High Strength M25)', cement: 1, sand: 1, granite: 2, grade: 'M25' },
  '1:1.5:3': { label: '1 : 1.5 : 3 (Structural RC M20)', cement: 1, sand: 1.5, granite: 3, grade: 'M20' },
  '1:2:4': { label: '1 : 2 : 4 (Standard RC M15)', cement: 1, sand: 2, granite: 4, grade: 'M15' },
  '1:3:6': { label: '1 : 3 : 6 (Blinding / Mass M10)', cement: 1, sand: 3, granite: 6, grade: 'M10' },
};

const FieldLabel: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <Text fontSize="11px" fontWeight="semibold" color="#475569" mb={1}>
    {children}
  </Text>
);

const ResultCard: React.FC<{
  label: string;
  value: string;
  sub?: string;
  accent?: boolean;
}> = ({ label, value, sub, accent }) => (
  <Box
    bg="white"
    p={3}
    borderRadius="10px"
    border={accent ? '1px solid #bfdbfe' : '1px solid #e2e8f0'}
  >
    <Text fontSize="11px" fontWeight={accent ? 'semibold' : 'medium'} color={accent ? '#1d4ed8' : '#64748b'}>
      {label}
    </Text>
    <Text fontSize="lg" fontWeight="bold" color={accent ? '#1e40af' : '#0f172a'} mt={0.5}>
      {value}
    </Text>
    {sub && (
      <Text fontSize="10px" color="#94a3b8" mt={0.5}>
        {sub}
      </Text>
    )}
  </Box>
);

export const QSCalculatorModal: React.FC<QSCalculatorModalProps> = ({
  isOpen,
  onClose,
  currency = '₦'
}) => {
  const [activeTab, setActiveTab] = useState<CalcTab>('concrete');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // 1. Concrete State
  const [concMode, setConcMode] = useState<'dimensions' | 'volume'>('dimensions');
  const [concLength, setConcLength] = useState(12);
  const [concWidth, setConcWidth] = useState(8);
  const [concThickness, setConcThickness] = useState(0.15);
  const [concDirectVol, setConcDirectVol] = useState(14.4);
  const [concMix, setConcMix] = useState<string>('1:2:4');
  const [concWastage, setConcWastage] = useState(5);
  const [cementBagPrice, setCementBagPrice] = useState(8500);
  const [sandTonPrice, setSandTonPrice] = useState(12000);
  const [graniteTonPrice, setGraniteTonPrice] = useState(18000);

  // 2. Blockwork State
  const [wallLength, setWallLength] = useState(25);
  const [wallHeight, setWallHeight] = useState(3.0);
  const [openingsArea, setOpeningsArea] = useState(6.5);
  const [blockType, setBlockType] = useState<'9inch' | '6inch' | '5inch'>('9inch');
  const [blockWastage, setBlockWastage] = useState(7);
  const [mortarRatio, setMortarRatio] = useState<'1:4' | '1:6'>('1:6');
  const [blockUnitPrice, setBlockUnitPrice] = useState(750);

  // 3. Rebar Steel State
  const [rebarDia, setRebarDia] = useState(16);
  const [barLengthM, setBarLengthM] = useState(12);
  const [barCount, setBarCount] = useState(45);
  const [rebarWastage, setRebarWastage] = useState(5);
  const [rebarTonPrice, setRebarTonPrice] = useState(980000);

  // 4. Excavation & BOQ Costing State
  const [excLength, setExcLength] = useState(40);
  const [excWidth, setExcWidth] = useState(0.9);
  const [excDepth, setExcDepth] = useState(1.2);
  const [swellFactor, setSwellFactor] = useState(25);
  const [truckCapM3, setTruckCapM3] = useState(20);
  const [excUnitRate, setExcUnitRate] = useState(4500);
  const [ohpPercent, setOhpPercent] = useState(15);
  const [vatPercent, setVatPercent] = useState(7.5);

  if (!isOpen) return null;

  const copySummary = (key: string, text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  };

  // --- CONCRETE CALCULATIONS ---
  const wetVolume =
    concMode === 'dimensions'
      ? Math.max(0, concLength * concWidth * concThickness)
      : Math.max(0, concDirectVol);
  const dryVolume = wetVolume * 1.54 * (1 + concWastage / 100);
  const mix = CONCRETE_MIXES[concMix] || CONCRETE_MIXES['1:2:4'];
  const totalRatioParts = mix.cement + mix.sand + mix.granite;
  const cementVolM3 = (mix.cement / totalRatioParts) * dryVolume;
  const cementBags = Math.ceil(cementVolM3 / 0.0347);
  const sandVolM3 = (mix.sand / totalRatioParts) * dryVolume;
  const sandTonnes = sandVolM3 * 1.6;
  const graniteVolM3 = (mix.granite / totalRatioParts) * dryVolume;
  const graniteTonnes = graniteVolM3 * 1.55;
  const waterLitres = Math.round(cementBags * 25);
  const concreteMatCost =
    cementBags * cementBagPrice + sandTonnes * sandTonPrice + graniteTonnes * graniteTonPrice;

  // --- BLOCKWORK CALCULATIONS ---
  const grossWallArea = Math.max(0, wallLength * wallHeight);
  const netWallArea = Math.max(0, grossWallArea - openingsArea);
  const baseBlocks = netWallArea * 10;
  const totalBlocks = Math.ceil(baseBlocks * (1 + blockWastage / 100));
  const mortarFactorPerM2 = blockType === '9inch' ? 0.028 : blockType === '6inch' ? 0.021 : 0.017;
  const mortarDryVol = netWallArea * mortarFactorPerM2 * 1.33;
  const mortarParts = mortarRatio === '1:4' ? 5 : 7;
  const blockCementBags = Math.ceil(((1 / mortarParts) * mortarDryVol) / 0.0347);
  const blockSandTonnes = ((mortarRatio === '1:4' ? 4 : 6) / mortarParts) * mortarDryVol * 1.6;
  const blockTotalCost =
    totalBlocks * blockUnitPrice + blockCementBags * cementBagPrice + blockSandTonnes * sandTonPrice;

  // --- REBAR CALCULATIONS ---
  const unitWeightKgPerM = (rebarDia * rebarDia) / 162.2;
  const totalLinearM = Math.max(0, barLengthM * barCount);
  const totalLinearWithWaste = totalLinearM * (1 + rebarWastage / 100);
  const totalRebarKg = totalLinearWithWaste * unitWeightKgPerM;
  const totalRebarTonnes = totalRebarKg / 1000;
  const lengths12mRequired = Math.ceil(totalLinearWithWaste / 12);
  const rebarCost = totalRebarTonnes * rebarTonPrice;

  // --- EXCAVATION & BOQ COSTING ---
  const bankVolumeM3 = Math.max(0, excLength * excWidth * excDepth);
  const looseVolumeM3 = bankVolumeM3 * (1 + swellFactor / 100);
  const tipperTrips = truckCapM3 > 0 ? Math.ceil(looseVolumeM3 / truckCapM3) : 0;
  const directExcCost = bankVolumeM3 * excUnitRate;
  const ohpAmount = directExcCost * (ohpPercent / 100);
  const subtotalBeforeVat = directExcCost + ohpAmount;
  const vatAmount = subtotalBeforeVat * (vatPercent / 100);
  const grandBoqTotal = subtotalBeforeVat + vatAmount;
  const compositeRatePerM3 = bankVolumeM3 > 0 ? grandBoqTotal / bankVolumeM3 : 0;

  const tabs: Array<{ id: CalcTab; label: string; icon: React.ReactNode }> = [
    { id: 'concrete', label: 'Concrete & Mix', icon: <Layers size={14} /> },
    { id: 'blockwork', label: 'Blockwork & Mortar', icon: <Grid size={14} /> },
    { id: 'rebar', label: 'Rebar Steel', icon: <Ruler size={14} /> },
    { id: 'excavation', label: 'Excavation & BOQ', icon: <Shovel size={14} /> },
  ];

  const handleReset = () => {
    setConcLength(12);
    setConcWidth(8);
    setConcThickness(0.15);
    setConcDirectVol(14.4);
    setWallLength(25);
    setWallHeight(3);
    setOpeningsArea(6.5);
    setBarLengthM(12);
    setBarCount(45);
    setExcLength(40);
    setExcWidth(0.9);
    setExcDepth(1.2);
  };

  return (
    <Box
      position="fixed"
      inset={0}
      zIndex={1500}
      bg="rgba(15, 23, 42, 0.45)"
      backdropFilter="blur(3px)"
      display="flex"
      alignItems="center"
      justifyContent="center"
      p={{ base: 3, sm: 5 }}
      onClick={onClose}
    >
      <Box
        bg="white"
        w="100%"
        maxW="880px"
        maxH="90vh"
        borderRadius="16px"
        border="1px solid #e2e8f0"
        boxShadow="0 24px 48px -12px rgba(15, 23, 42, 0.18)"
        display="flex"
        flexDirection="column"
        overflow="hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Minimal Header */}
        <Flex
          px={5}
          py={3.5}
          bg="white"
          borderBottom="1px solid #e2e8f0"
          align="center"
          justify="space-between"
          flexShrink={0}
        >
          <Flex align="center" gap={3}>
            <Flex
              w="36px"
              h="36px"
              borderRadius="10px"
              bg="#eff6ff"
              color="#2563eb"
              align="center"
              justify="center"
              flexShrink={0}
            >
              <Calculator size={18} />
            </Flex>
            <Box>
              <Heading size="sm" color="#0f172a" fontWeight="bold">
                QS Calculator
              </Heading>
              <Text fontSize="11px" color="#64748b">
                Static field takeoff for concrete, masonry, rebar &amp; excavation rates
              </Text>
            </Box>
          </Flex>

          <Button
            size="xs"
            variant="ghost"
            color="#64748b"
            _hover={{ bg: '#f1f5f9', color: '#0f172a' }}
            onClick={onClose}
            aria-label="Close QS Calculator"
          >
            <X size={16} />
          </Button>
        </Flex>

        {/* Minimal Underline Tabs */}
        <Flex
          px={5}
          bg="#f8fafc"
          borderBottom="1px solid #e2e8f0"
          gap={2}
          overflowX="auto"
          flexShrink={0}
        >
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <Button
                key={tab.id}
                type="button"
                variant="plain"
                onClick={() => setActiveTab(tab.id)}
                display="inline-flex"
                alignItems="center"
                gap={1.5}
                px={3}
                py={2.5}
                h="auto"
                borderRadius={0}
                fontSize="xs"
                fontWeight={isActive ? 'bold' : 'medium'}
                color={isActive ? '#2563eb' : '#64748b'}
                borderBottom={isActive ? '2px solid #2563eb' : '2px solid transparent'}
                _hover={{ color: isActive ? '#2563eb' : '#0f172a' }}
                whiteSpace="nowrap"
                cursor="pointer"
                transition="all 0.15s ease"
              >
                {tab.icon}
                {tab.label}
              </Button>
            );
          })}
        </Flex>

        {/* Scrollable Content */}
        <Box p={5} overflowY="auto" flex="1" bg="white">
          {activeTab === 'concrete' && (
            <SimpleGrid columns={{ base: 1, lg: 2 }} gap={5} alignItems="stretch">
              <Stack gap={3.5}>
                <Flex align="center" justify="space-between" gap={2}>
                  <Flex align="center">
                    <Text fontSize="xs" fontWeight="bold" color="#0f172a">
                      Concrete Inputs
                    </Text>
                    <HelpTip text="Applies 1.54 dry-to-wet bulking factor and standard 50kg cement bag yield (0.0347 m³/bag)." />
                  </Flex>

                  <Flex bg="#f1f5f9" p="2px" borderRadius="8px" gap={0.5}>
                    <Button
                      type="button"
                      size="2xs"
                      variant="plain"
                      px={2.5}
                      borderRadius="6px"
                      bg={concMode === 'dimensions' ? 'white' : 'transparent'}
                      color={concMode === 'dimensions' ? '#0f172a' : '#64748b'}
                      fontWeight={concMode === 'dimensions' ? 'semibold' : 'medium'}
                      boxShadow={concMode === 'dimensions' ? 'xs' : 'none'}
                      onClick={() => setConcMode('dimensions')}
                    >
                      L × W × D
                    </Button>
                    <Button
                      type="button"
                      size="2xs"
                      variant="plain"
                      px={2.5}
                      borderRadius="6px"
                      bg={concMode === 'volume' ? 'white' : 'transparent'}
                      color={concMode === 'volume' ? '#0f172a' : '#64748b'}
                      fontWeight={concMode === 'volume' ? 'semibold' : 'medium'}
                      boxShadow={concMode === 'volume' ? 'xs' : 'none'}
                      onClick={() => setConcMode('volume')}
                    >
                      Direct m³
                    </Button>
                  </Flex>
                </Flex>

                {concMode === 'dimensions' ? (
                  <SimpleGrid columns={3} gap={2.5}>
                    <Box>
                      <FieldLabel>Length (m)</FieldLabel>
                      <Input
                        size="sm"
                        type="number"
                        step="0.1"
                        min="0"
                        value={concLength}
                        onChange={(e) => setConcLength(Number(e.target.value))}
                      />
                    </Box>
                    <Box>
                      <FieldLabel>Width (m)</FieldLabel>
                      <Input
                        size="sm"
                        type="number"
                        step="0.1"
                        min="0"
                        value={concWidth}
                        onChange={(e) => setConcWidth(Number(e.target.value))}
                      />
                    </Box>
                    <Box>
                      <FieldLabel>Depth / Slab (m)</FieldLabel>
                      <Input
                        size="sm"
                        type="number"
                        step="0.01"
                        min="0"
                        value={concThickness}
                        onChange={(e) => setConcThickness(Number(e.target.value))}
                      />
                    </Box>
                  </SimpleGrid>
                ) : (
                  <Box>
                    <FieldLabel>Wet Concrete Volume (m³)</FieldLabel>
                    <Input
                      size="sm"
                      type="number"
                      step="0.1"
                      min="0"
                      value={concDirectVol}
                      onChange={(e) => setConcDirectVol(Number(e.target.value))}
                    />
                  </Box>
                )}

                <SimpleGrid columns={2} gap={2.5}>
                  <Box>
                    <FieldLabel>Mix Ratio</FieldLabel>
                    <NativeSelect.Root size="sm">
                      <NativeSelect.Field value={concMix} onChange={(e) => setConcMix(e.target.value)}>
                        {Object.entries(CONCRETE_MIXES).map(([k, v]) => (
                          <option key={k} value={k}>
                            {v.label}
                          </option>
                        ))}
                      </NativeSelect.Field>
                    </NativeSelect.Root>
                  </Box>
                  <Box>
                    <FieldLabel>Wastage (%)</FieldLabel>
                    <Input
                      size="sm"
                      type="number"
                      min="0"
                      max="30"
                      value={concWastage}
                      onChange={(e) => setConcWastage(Number(e.target.value))}
                    />
                  </Box>
                </SimpleGrid>

                <Box pt={2} borderTop="1px solid #f1f5f9">
                  <Text fontSize="10px" fontWeight="bold" color="#94a3b8" textTransform="uppercase" letterSpacing="0.05em" mb={2}>
                    Local Rate Assumptions ({currency})
                  </Text>
                  <SimpleGrid columns={3} gap={2.5}>
                    <Box>
                      <FieldLabel>Cement / Bag</FieldLabel>
                      <Input
                        size="xs"
                        type="number"
                        value={cementBagPrice}
                        onChange={(e) => setCementBagPrice(Number(e.target.value))}
                      />
                    </Box>
                    <Box>
                      <FieldLabel>Sand / Ton</FieldLabel>
                      <Input
                        size="xs"
                        type="number"
                        value={sandTonPrice}
                        onChange={(e) => setSandTonPrice(Number(e.target.value))}
                      />
                    </Box>
                    <Box>
                      <FieldLabel>Granite / Ton</FieldLabel>
                      <Input
                        size="xs"
                        type="number"
                        value={graniteTonPrice}
                        onChange={(e) => setGraniteTonPrice(Number(e.target.value))}
                      />
                    </Box>
                  </SimpleGrid>
                </Box>
              </Stack>

              {/* Right Takeoff Panel */}
              <Flex
                direction="column"
                justify="space-between"
                bg="#f8fafc"
                border="1px solid #e2e8f0"
                borderRadius="12px"
                p={4}
                gap={3.5}
              >
                <Box>
                  <Flex align="center" justify="space-between" mb={3}>
                    <Text fontSize="11px" fontWeight="bold" color="#64748b" textTransform="uppercase" letterSpacing="0.05em">
                      Material Takeoff ({mix.grade})
                    </Text>
                    <Button
                      type="button"
                      size="2xs"
                      variant="ghost"
                      color="#2563eb"
                      onClick={() =>
                        copySummary(
                          'conc',
                          `Concrete (${mix.grade}): ${wetVolume.toFixed(2)} m³ wet | ${cementBags} Bags Cement | ${sandTonnes.toFixed(1)}t Sand | ${graniteTonnes.toFixed(1)}t Granite | Est. ${currency}${Math.round(concreteMatCost).toLocaleString()}`
                        )
                      }
                    >
                      {copiedKey === 'conc' ? <Check size={12} /> : <Copy size={12} />}
                      {copiedKey === 'conc' ? 'Copied' : 'Copy'}
                    </Button>
                  </Flex>

                  <SimpleGrid columns={2} gap={2.5}>
                    <ResultCard
                      label="Wet Pour Volume"
                      value={`${wetVolume.toFixed(2)} m³`}
                      sub={`Dry vol: ${dryVolume.toFixed(2)} m³`}
                    />
                    <ResultCard
                      label="Cement (50kg Bags)"
                      value={`${cementBags.toLocaleString()} Bags`}
                      sub={`${(cementBags * 0.05).toFixed(2)} Metric Tonnes`}
                      accent
                    />
                    <ResultCard
                      label="Sharp Sand"
                      value={`${sandTonnes.toFixed(2)} Tons`}
                      sub={`${sandVolM3.toFixed(2)} m³ loose`}
                    />
                    <ResultCard
                      label="Crushed Granite (20mm)"
                      value={`${graniteTonnes.toFixed(2)} Tons`}
                      sub={`${graniteVolM3.toFixed(2)} m³ • ${waterLitres.toLocaleString()} L water`}
                    />
                  </SimpleGrid>
                </Box>

                <Flex
                  bg="white"
                  border="1px solid #cbd5e1"
                  borderRadius="10px"
                  p={3.5}
                  align="center"
                  justify="space-between"
                >
                  <Box>
                    <Text fontSize="10px" fontWeight="bold" color="#64748b" textTransform="uppercase">
                      Estimated Material Value
                    </Text>
                    <Text fontSize="11px" color="#64748b">
                      Rate: {currency}
                      {wetVolume > 0 ? Math.round(concreteMatCost / wetVolume).toLocaleString() : 0} / m³
                    </Text>
                  </Box>
                  <Text fontSize="xl" fontWeight="bold" color="#0f172a">
                    {currency}
                    {Math.round(concreteMatCost).toLocaleString()}
                  </Text>
                </Flex>
              </Flex>
            </SimpleGrid>
          )}

          {activeTab === 'blockwork' && (
            <SimpleGrid columns={{ base: 1, lg: 2 }} gap={5} alignItems="stretch">
              <Stack gap={3.5}>
                <Flex align="center">
                  <Text fontSize="xs" fontWeight="bold" color="#0f172a">
                    Masonry &amp; Wall Dimensions
                  </Text>
                  <HelpTip text="Uses standard 450mm × 225mm sandcrete hollow block face area (10 blocks/m²) minus door/window openings." />
                </Flex>

                <SimpleGrid columns={3} gap={2.5}>
                  <Box>
                    <FieldLabel>Wall Length (m)</FieldLabel>
                    <Input
                      size="sm"
                      type="number"
                      step="0.5"
                      min="0"
                      value={wallLength}
                      onChange={(e) => setWallLength(Number(e.target.value))}
                    />
                  </Box>
                  <Box>
                    <FieldLabel>Wall Height (m)</FieldLabel>
                    <Input
                      size="sm"
                      type="number"
                      step="0.1"
                      min="0"
                      value={wallHeight}
                      onChange={(e) => setWallHeight(Number(e.target.value))}
                    />
                  </Box>
                  <Box>
                    <FieldLabel>Openings (m²)</FieldLabel>
                    <Input
                      size="sm"
                      type="number"
                      step="0.5"
                      min="0"
                      value={openingsArea}
                      onChange={(e) => setOpeningsArea(Number(e.target.value))}
                    />
                  </Box>
                </SimpleGrid>

                <SimpleGrid columns={2} gap={2.5}>
                  <Box>
                    <FieldLabel>Block Thickness</FieldLabel>
                    <NativeSelect.Root size="sm">
                      <NativeSelect.Field value={blockType} onChange={(e) => setBlockType(e.target.value as any)}>
                        <option value="9inch">9-Inch Hollow (225mm)</option>
                        <option value="6inch">6-Inch Hollow (150mm)</option>
                        <option value="5inch">5-Inch Partition (125mm)</option>
                      </NativeSelect.Field>
                    </NativeSelect.Root>
                  </Box>
                  <Box>
                    <FieldLabel>Mortar Mix Ratio</FieldLabel>
                    <NativeSelect.Root size="sm">
                      <NativeSelect.Field value={mortarRatio} onChange={(e) => setMortarRatio(e.target.value as any)}>
                        <option value="1:6">1 : 6 (Standard Masonry)</option>
                        <option value="1:4">1 : 4 (Load-Bearing / Damp)</option>
                      </NativeSelect.Field>
                    </NativeSelect.Root>
                  </Box>
                </SimpleGrid>

                <SimpleGrid columns={2} gap={2.5}>
                  <Box>
                    <FieldLabel>Breakage Waste (%)</FieldLabel>
                    <Input
                      size="sm"
                      type="number"
                      min="0"
                      max="25"
                      value={blockWastage}
                      onChange={(e) => setBlockWastage(Number(e.target.value))}
                    />
                  </Box>
                  <Box>
                    <FieldLabel>Unit Block Price ({currency})</FieldLabel>
                    <Input
                      size="sm"
                      type="number"
                      min="0"
                      value={blockUnitPrice}
                      onChange={(e) => setBlockUnitPrice(Number(e.target.value))}
                    />
                  </Box>
                </SimpleGrid>
              </Stack>

              <Flex
                direction="column"
                justify="space-between"
                bg="#f8fafc"
                border="1px solid #e2e8f0"
                borderRadius="12px"
                p={4}
                gap={3.5}
              >
                <Box>
                  <Flex align="center" justify="space-between" mb={3}>
                    <Text fontSize="11px" fontWeight="bold" color="#64748b" textTransform="uppercase" letterSpacing="0.05em">
                      Blockwork &amp; Mortar Takeoff
                    </Text>
                    <Button
                      type="button"
                      size="2xs"
                      variant="ghost"
                      color="#2563eb"
                      onClick={() =>
                        copySummary(
                          'block',
                          `Blockwork (${netWallArea.toFixed(1)} m² net): ${totalBlocks} Blocks | ${blockCementBags} Cement Bags | ${blockSandTonnes.toFixed(2)}t Sand | Est. ${currency}${Math.round(blockTotalCost).toLocaleString()}`
                        )
                      }
                    >
                      {copiedKey === 'block' ? <Check size={12} /> : <Copy size={12} />}
                      {copiedKey === 'block' ? 'Copied' : 'Copy'}
                    </Button>
                  </Flex>

                  <SimpleGrid columns={2} gap={2.5}>
                    <ResultCard
                      label="Net Wall Area"
                      value={`${netWallArea.toFixed(2)} m²`}
                      sub={`Gross: ${grossWallArea.toFixed(2)} m²`}
                    />
                    <ResultCard
                      label="Blocks Required"
                      value={`${totalBlocks.toLocaleString()} Pcs`}
                      sub={`Incl. ${blockWastage}% allowance`}
                      accent
                    />
                    <ResultCard
                      label="Mortar Cement (50kg)"
                      value={`${blockCementBags} Bags`}
                      sub={`Ratio ${mortarRatio}`}
                    />
                    <ResultCard
                      label="Plaster / Sharp Sand"
                      value={`${blockSandTonnes.toFixed(2)} Tons`}
                      sub="Bedding & vertical joints"
                    />
                  </SimpleGrid>
                </Box>

                <Flex
                  bg="white"
                  border="1px solid #cbd5e1"
                  borderRadius="10px"
                  p={3.5}
                  align="center"
                  justify="space-between"
                >
                  <Box>
                    <Text fontSize="10px" fontWeight="bold" color="#64748b" textTransform="uppercase">
                      Estimated Wall Cost
                    </Text>
                    <Text fontSize="11px" color="#64748b">
                      Rate: {currency}
                      {netWallArea > 0 ? Math.round(blockTotalCost / netWallArea).toLocaleString() : 0} / m²
                    </Text>
                  </Box>
                  <Text fontSize="xl" fontWeight="bold" color="#0f172a">
                    {currency}
                    {Math.round(blockTotalCost).toLocaleString()}
                  </Text>
                </Flex>
              </Flex>
            </SimpleGrid>
          )}

          {activeTab === 'rebar' && (
            <SimpleGrid columns={{ base: 1, lg: 2 }} gap={5} alignItems="stretch">
              <Stack gap={3.5}>
                <Flex align="center">
                  <Text fontSize="xs" fontWeight="bold" color="#0f172a">
                    Reinforcement Steel Specifications
                  </Text>
                  <HelpTip text="Computes theoretical steel mass using standard engineering formula: Unit Weight (kg/m) = D² / 162.2, then converts to 12m commercial lengths." />
                </Flex>

                <SimpleGrid columns={2} gap={2.5}>
                  <Box>
                    <FieldLabel>Bar Diameter (mm)</FieldLabel>
                    <NativeSelect.Root size="sm">
                      <NativeSelect.Field value={rebarDia} onChange={(e) => setRebarDia(Number(e.target.value))}>
                        {[8, 10, 12, 16, 20, 25, 32].map((d) => (
                          <option key={d} value={d}>
                            Y{d} ({d}mm High-Yield TMT)
                          </option>
                        ))}
                      </NativeSelect.Field>
                    </NativeSelect.Root>
                  </Box>
                  <Box>
                    <FieldLabel>Cut Length per Bar (m)</FieldLabel>
                    <Input
                      size="sm"
                      type="number"
                      step="0.1"
                      min="0"
                      value={barLengthM}
                      onChange={(e) => setBarLengthM(Number(e.target.value))}
                    />
                  </Box>
                </SimpleGrid>

                <SimpleGrid columns={3} gap={2.5}>
                  <Box>
                    <FieldLabel>Bar Count</FieldLabel>
                    <Input
                      size="sm"
                      type="number"
                      min="1"
                      value={barCount}
                      onChange={(e) => setBarCount(Number(e.target.value))}
                    />
                  </Box>
                  <Box>
                    <FieldLabel>Lap &amp; Offcut (%)</FieldLabel>
                    <Input
                      size="sm"
                      type="number"
                      min="0"
                      max="25"
                      value={rebarWastage}
                      onChange={(e) => setRebarWastage(Number(e.target.value))}
                    />
                  </Box>
                  <Box>
                    <FieldLabel>Price / Ton ({currency})</FieldLabel>
                    <Input
                      size="sm"
                      type="number"
                      min="0"
                      value={rebarTonPrice}
                      onChange={(e) => setRebarTonPrice(Number(e.target.value))}
                    />
                  </Box>
                </SimpleGrid>
              </Stack>

              <Flex
                direction="column"
                justify="space-between"
                bg="#f8fafc"
                border="1px solid #e2e8f0"
                borderRadius="12px"
                p={4}
                gap={3.5}
              >
                <Box>
                  <Flex align="center" justify="space-between" mb={3}>
                    <Text fontSize="11px" fontWeight="bold" color="#64748b" textTransform="uppercase" letterSpacing="0.05em">
                      Bar Bending Weight Summary
                    </Text>
                    <Button
                      type="button"
                      size="2xs"
                      variant="ghost"
                      color="#2563eb"
                      onClick={() =>
                        copySummary(
                          'rebar',
                          `Rebar Y${rebarDia}: ${lengths12mRequired} lengths (12m) | ${totalRebarKg.toFixed(1)} kg (${totalRebarTonnes.toFixed(3)} Tonnes) | Est. ${currency}${Math.round(rebarCost).toLocaleString()}`
                        )
                      }
                    >
                      {copiedKey === 'rebar' ? <Check size={12} /> : <Copy size={12} />}
                      {copiedKey === 'rebar' ? 'Copied' : 'Copy'}
                    </Button>
                  </Flex>

                  <SimpleGrid columns={2} gap={2.5}>
                    <ResultCard
                      label="Unit Mass (D²/162.2)"
                      value={`${unitWeightKgPerM.toFixed(3)} kg/m`}
                      sub={`${(unitWeightKgPerM * 12).toFixed(2)} kg / 12m bar`}
                    />
                    <ResultCard
                      label="12m Commercial Lengths"
                      value={`${lengths12mRequired.toLocaleString()} Lengths`}
                      sub={`Total run: ${totalLinearWithWaste.toFixed(1)} m`}
                      accent
                    />
                    <ResultCard label="Total Steel Weight" value={`${totalRebarKg.toFixed(1)} kg`} />
                    <ResultCard label="Total Tonnage (MT)" value={`${totalRebarTonnes.toFixed(3)} Tons`} />
                  </SimpleGrid>
                </Box>

                <Flex
                  bg="white"
                  border="1px solid #cbd5e1"
                  borderRadius="10px"
                  p={3.5}
                  align="center"
                  justify="space-between"
                >
                  <Box>
                    <Text fontSize="10px" fontWeight="bold" color="#64748b" textTransform="uppercase">
                      Estimated Rebar Cost
                    </Text>
                    <Text fontSize="11px" color="#64748b">
                      Per 12m bar: {currency}
                      {Math.round(((unitWeightKgPerM * 12) / 1000) * rebarTonPrice).toLocaleString()}
                    </Text>
                  </Box>
                  <Text fontSize="xl" fontWeight="bold" color="#0f172a">
                    {currency}
                    {Math.round(rebarCost).toLocaleString()}
                  </Text>
                </Flex>
              </Flex>
            </SimpleGrid>
          )}

          {activeTab === 'excavation' && (
            <SimpleGrid columns={{ base: 1, lg: 2 }} gap={5} alignItems="stretch">
              <Stack gap={3.5}>
                <Flex align="center">
                  <Text fontSize="xs" fontWeight="bold" color="#0f172a">
                    Excavation Haulage &amp; BOQ Rate Build-Up
                  </Text>
                  <HelpTip text="Calculates bank vs bulked loose volume for tipper cart-away plus composite BOQ rate including Overhead & Profit (OH&P) and VAT." />
                </Flex>

                <SimpleGrid columns={3} gap={2.5}>
                  <Box>
                    <FieldLabel>Length (m)</FieldLabel>
                    <Input
                      size="sm"
                      type="number"
                      step="0.5"
                      min="0"
                      value={excLength}
                      onChange={(e) => setExcLength(Number(e.target.value))}
                    />
                  </Box>
                  <Box>
                    <FieldLabel>Width (m)</FieldLabel>
                    <Input
                      size="sm"
                      type="number"
                      step="0.1"
                      min="0"
                      value={excWidth}
                      onChange={(e) => setExcWidth(Number(e.target.value))}
                    />
                  </Box>
                  <Box>
                    <FieldLabel>Depth (m)</FieldLabel>
                    <Input
                      size="sm"
                      type="number"
                      step="0.1"
                      min="0"
                      value={excDepth}
                      onChange={(e) => setExcDepth(Number(e.target.value))}
                    />
                  </Box>
                </SimpleGrid>

                <SimpleGrid columns={2} gap={2.5}>
                  <Box>
                    <FieldLabel>Soil Bulking (%)</FieldLabel>
                    <Input
                      size="sm"
                      type="number"
                      min="0"
                      max="60"
                      value={swellFactor}
                      onChange={(e) => setSwellFactor(Number(e.target.value))}
                    />
                  </Box>
                  <Box>
                    <FieldLabel>Tipper Capacity (m³)</FieldLabel>
                    <Input
                      size="sm"
                      type="number"
                      min="1"
                      value={truckCapM3}
                      onChange={(e) => setTruckCapM3(Number(e.target.value))}
                    />
                  </Box>
                </SimpleGrid>

                <SimpleGrid columns={3} gap={2.5}>
                  <Box>
                    <FieldLabel>Direct Rate ({currency}/m³)</FieldLabel>
                    <Input
                      size="sm"
                      type="number"
                      min="0"
                      value={excUnitRate}
                      onChange={(e) => setExcUnitRate(Number(e.target.value))}
                    />
                  </Box>
                  <Box>
                    <FieldLabel>OH&amp;P (%)</FieldLabel>
                    <Input
                      size="sm"
                      type="number"
                      step="0.5"
                      min="0"
                      value={ohpPercent}
                      onChange={(e) => setOhpPercent(Number(e.target.value))}
                    />
                  </Box>
                  <Box>
                    <FieldLabel>VAT (%)</FieldLabel>
                    <Input
                      size="sm"
                      type="number"
                      step="0.5"
                      min="0"
                      value={vatPercent}
                      onChange={(e) => setVatPercent(Number(e.target.value))}
                    />
                  </Box>
                </SimpleGrid>
              </Stack>

              <Flex
                direction="column"
                justify="space-between"
                bg="#f8fafc"
                border="1px solid #e2e8f0"
                borderRadius="12px"
                p={4}
                gap={3.5}
              >
                <Box>
                  <Flex align="center" justify="space-between" mb={3}>
                    <Text fontSize="11px" fontWeight="bold" color="#64748b" textTransform="uppercase" letterSpacing="0.05em">
                      Excavation &amp; BOQ Summary
                    </Text>
                    <Button
                      type="button"
                      size="2xs"
                      variant="ghost"
                      color="#2563eb"
                      onClick={() =>
                        copySummary(
                          'exc',
                          `Excavation: ${bankVolumeM3.toFixed(2)} m³ bank (${looseVolumeM3.toFixed(2)} m³ loose, ${tipperTrips} trips) | Composite Rate: ${currency}${Math.round(compositeRatePerM3).toLocaleString()}/m³ | Total: ${currency}${Math.round(grandBoqTotal).toLocaleString()}`
                        )
                      }
                    >
                      {copiedKey === 'exc' ? <Check size={12} /> : <Copy size={12} />}
                      {copiedKey === 'exc' ? 'Copied' : 'Copy'}
                    </Button>
                  </Flex>

                  <SimpleGrid columns={2} gap={2.5}>
                    <ResultCard
                      label="Bank Volume"
                      value={`${bankVolumeM3.toFixed(2)} m³`}
                      sub={`Loose: ${looseVolumeM3.toFixed(2)} m³ (+${swellFactor}%)`}
                    />
                    <ResultCard
                      label="Haulage Trips"
                      value={`${tipperTrips.toLocaleString()} Loads`}
                      sub={`@ ${truckCapM3} m³ per tipper`}
                      accent
                    />
                    <ResultCard
                      label={`Direct + OH&P (${ohpPercent}%)`}
                      value={`${currency}${Math.round(subtotalBeforeVat).toLocaleString()}`}
                      sub={`VAT (${vatPercent}%): ${currency}${Math.round(vatAmount).toLocaleString()}`}
                    />
                    <ResultCard
                      label="Composite BOQ Rate"
                      value={`${currency}${Math.round(compositeRatePerM3).toLocaleString()} / m³`}
                      sub="All-in tendered unit rate"
                    />
                  </SimpleGrid>
                </Box>

                <Flex
                  bg="white"
                  border="1px solid #cbd5e1"
                  borderRadius="10px"
                  p={3.5}
                  align="center"
                  justify="space-between"
                >
                  <Box>
                    <Text fontSize="10px" fontWeight="bold" color="#64748b" textTransform="uppercase">
                      Total Tender BOQ Amount
                    </Text>
                    <Text fontSize="11px" color="#64748b">
                      Direct cost: {currency}
                      {Math.round(directExcCost).toLocaleString()}
                    </Text>
                  </Box>
                  <Text fontSize="xl" fontWeight="bold" color="#0f172a">
                    {currency}
                    {Math.round(grandBoqTotal).toLocaleString()}
                  </Text>
                </Flex>
              </Flex>
            </SimpleGrid>
          )}
        </Box>

        {/* Minimal Footer */}
        <Flex
          px={5}
          py={3}
          bg="#f8fafc"
          borderTop="1px solid #e2e8f0"
          align="center"
          justify="space-between"
          gap={3}
          flexWrap="wrap"
          flexShrink={0}
        >
          <Text fontSize="11px" color="#64748b">
            BS 8110 / Eurocode 2 static takeoff reference
          </Text>
          <Flex gap={2}>
            <Button
              type="button"
              size="xs"
              variant="outline"
              borderColor="#cbd5e1"
              color="#475569"
              onClick={handleReset}
            >
              <RotateCcw size={12} /> Reset Defaults
            </Button>
            <Button
              type="button"
              size="xs"
              bg="#0f172a"
              color="white"
              _hover={{ bg: '#1e293b' }}
              onClick={onClose}
            >
              Done
            </Button>
          </Flex>
        </Flex>
      </Box>
    </Box>
  );
};
