import React from 'react';
import { Box, Text } from '@chakra-ui/react';

interface FormattedMessageTextProps {
  content: string;
  isUser?: boolean;
}

const renderInlineFormatting = (text: string, isUser?: boolean): React.ReactNode[] => {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <Text as="span" key={idx} fontWeight="bold" color={isUser ? 'white' : '#0f172a'}>
          {part.slice(2, -2)}
        </Text>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <Text
          as="span"
          key={idx}
          fontFamily="mono"
          fontSize="0.9em"
          px={1.5}
          py={0.5}
          borderRadius="4px"
          bg={isUser ? 'rgba(255,255,255,0.16)' : '#f1f5f9'}
          color={isUser ? 'white' : '#0f172a'}
        >
          {part.slice(1, -1)}
        </Text>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
};

export const FormattedMessageText: React.FC<FormattedMessageTextProps> = ({ content, isUser }) => {
  const lines = (content || '').split('\n');

  return (
    <Box display="flex" flexDirection="column" gap={1.5}>
      {lines.map((line, idx) => {
        const trimmed = line.trim();
        if (!trimmed) {
          return <Box key={idx} h={1} />;
        }

        const bulletMatch = trimmed.match(/^[-•*]\s+(.+)$/);
        if (bulletMatch) {
          return (
            <Box key={idx} display="flex" alignItems="flex-start" gap={2} pl={1}>
              <Text as="span" fontWeight="bold" color={isUser ? 'white' : '#2563eb'} lineHeight="1.5">
                •
              </Text>
              <Text as="span" flex="1" lineHeight="1.55">
                {renderInlineFormatting(bulletMatch[1], isUser)}
              </Text>
            </Box>
          );
        }

        const numMatch = trimmed.match(/^(\d+[.)])\s+(.+)$/);
        if (numMatch) {
          return (
            <Box key={idx} display="flex" alignItems="flex-start" gap={2} pl={1}>
              <Text as="span" fontWeight="semibold" color={isUser ? 'white' : '#2563eb'} minW="18px" lineHeight="1.5">
                {numMatch[1]}
              </Text>
              <Text as="span" flex="1" lineHeight="1.55">
                {renderInlineFormatting(numMatch[2], isUser)}
              </Text>
            </Box>
          );
        }

        return (
          <Text key={idx} lineHeight="1.55">
            {renderInlineFormatting(trimmed, isUser)}
          </Text>
        );
      })}
    </Box>
  );
};
