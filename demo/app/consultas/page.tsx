"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import NextLink from "next/link";
import {
  Box, Flex, HStack, VStack, Text, Heading, Button, Badge,
  Card, CardBody,
  Modal, ModalOverlay, ModalContent, ModalHeader, ModalBody, ModalCloseButton,
  Divider, Spinner,
  useDisclosure, useToast,
} from "@chakra-ui/react";
import { useAuth } from "@/store/auth";
import { getConsultas, cancelarConsulta, getProntuario, type Consulta, type Prontuario } from "@/lib/api";

type StatusKey = "Agendada" | "Confirmada" | "Cancelada" | "Concluida";

const STATUS: Record<StatusKey, { label: string; colorScheme: string }> = {
  Agendada:  { label: "Agendada",   colorScheme: "yellow" },
  Confirmada:{ label: "Confirmada", colorScheme: "green"  },
  Cancelada: { label: "Cancelada",  colorScheme: "red"    },
  Concluida: { label: "Concluída",  colorScheme: "gray"   },
};

export default function ConsultasPage() {
  const { token, nome, clear } = useAuth();
  const router = useRouter();
  const toast = useToast();
  const { isOpen, onOpen, onClose } = useDisclosure();

  const [consultas, setConsultas] = useState<Consulta[]>([]);
  const [loading, setLoading] = useState(true);
  const [prontuario, setProntuario] = useState<Prontuario | null>(null);
  const [prontuarioLoading, setProntuarioLoading] = useState(false);

  useEffect(() => {
    if (!token) { router.replace("/login"); return; }
    getConsultas(token)
      .then(setConsultas)
      .catch(() => toast({ title: "Erro ao carregar consultas", status: "error" }))
      .finally(() => setLoading(false));
  }, [token, router, toast]);

  async function handleCancel(id: number) {
    if (!token || !confirm("Cancelar esta consulta?")) return;
    try {
      await cancelarConsulta(token, id);
      setConsultas((prev) => prev.map((c) => c.id === id ? { ...c, status: "Cancelada" } : c));
      toast({ title: "Consulta cancelada", status: "info", duration: 2000 });
    } catch (err) {
      toast({ title: err instanceof Error ? err.message : "Erro", status: "error" });
    }
  }

  async function verProntuario(id: number) {
    if (!token) return;
    setProntuario(null);
    onOpen();
    setProntuarioLoading(true);
    try {
      const p = await getProntuario(token, id);
      setProntuario(p);
    } catch {
      toast({ title: "Prontuário não encontrado", status: "warning" });
      onClose();
    } finally {
      setProntuarioLoading(false);
    }
  }

  const stats = {
    agendadas:  consultas.filter((c) => c.status === "Agendada").length,
    confirmadas: consultas.filter((c) => c.status === "Confirmada").length,
    total: consultas.length,
  };

  return (
    <Box minH="100vh" bg="gray.50">
      {/* Header */}
      <Box bg="white" borderBottomWidth="1px" borderColor="gray.200" position="sticky" top={0} zIndex={10}>
        <Flex maxW="3xl" mx="auto" px={6} h="64px" align="center" justify="space-between">
          <HStack spacing={3}>
            <Box w={8} h={8} borderRadius="lg" bg="brand.50" display="flex" alignItems="center" justifyContent="center">
              <Text fontSize="lg">🏥</Text>
            </Box>
            <Text fontWeight="bold" color="gray.800">MedAgenda</Text>
          </HStack>
          <HStack spacing={3}>
            <Text fontSize="sm" color="gray.500" display={{ base: "none", sm: "block" }}>
              Olá, <Text as="strong" color="gray.800">{nome}</Text>
            </Text>
            <Button as={NextLink} href="/agendamento" size="sm" colorScheme="brand">
              + Nova consulta
            </Button>
            <Button size="sm" variant="ghost" colorScheme="gray" onClick={() => { clear(); router.replace("/login"); }}>
              Sair
            </Button>
          </HStack>
        </Flex>
      </Box>

      <Box maxW="3xl" mx="auto" px={6} py={8}>
        <Heading size="md" mb={6}>Minhas consultas</Heading>

        {/* Stats */}
        {!loading && consultas.length > 0 && (
          <HStack spacing={3} mb={8}>
            <StatCard label="Total"       value={stats.total}       color="gray.800" />
            <StatCard label="Agendadas"   value={stats.agendadas}   color="orange.500" />
            <StatCard label="Confirmadas" value={stats.confirmadas} color="green.600" />
          </HStack>
        )}

        {loading && <Flex justify="center" py={12}><Spinner color="brand.500" size="lg" /></Flex>}

        {/* Empty */}
        {!loading && consultas.length === 0 && (
          <VStack py={20} spacing={4}>
            <Text fontSize="4xl">📅</Text>
            <Text fontWeight="semibold" color="gray.700">Nenhuma consulta agendada</Text>
            <Text fontSize="sm" color="gray.500">Agende sua primeira consulta em poucos passos.</Text>
            <Button as={NextLink} href="/agendamento" colorScheme="brand" size="md">
              Agendar agora
            </Button>
          </VStack>
        )}

        {/* Lista */}
        <VStack spacing={3} align="stretch">
          {consultas.map((c) => (
            <Card key={c.id} variant="outline">
              <CardBody p={5}>
                <Flex align="start" gap={4}>
                  <Box
                    flexShrink={0} w={10} h={10} borderRadius="xl"
                    bg="brand.50" display="flex" alignItems="center" justifyContent="center"
                  >
                    <Text>👨‍⚕️</Text>
                  </Box>
                  <Box flex={1}>
                    <Flex align="start" justify="space-between" gap={2}>
                      <Box>
                        <Text fontWeight="semibold" color="gray.800">{c.medico}</Text>
                        <Text fontSize="sm" color="gray.500">{c.especialidade}</Text>
                      </Box>
                      <Badge
                        colorScheme={STATUS[c.status as StatusKey]?.colorScheme ?? "gray"}
                        variant="subtle"
                        flexShrink={0}
                      >
                        {STATUS[c.status as StatusKey]?.label ?? c.status}
                      </Badge>
                    </Flex>

                    <HStack mt={2} spacing={4} color="gray.500" fontSize="sm">
                      <Text>📅 {new Date(c.dataHora).toLocaleDateString("pt-BR", { dateStyle: "long" })}</Text>
                      <Text>🕐 {new Date(c.dataHora).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</Text>
                    </HStack>

                    {c.observacoes && (
                      <Text mt={2} fontSize="sm" color="gray.400" fontStyle="italic">&ldquo;{c.observacoes}&rdquo;</Text>
                    )}

                    <HStack mt={3} spacing={3}>
                      {c.status === "Agendada" && (
                        <Button size="xs" colorScheme="red" variant="ghost" onClick={() => handleCancel(c.id)}>
                          Cancelar consulta
                        </Button>
                      )}
                      {c.status === "Concluida" && (
                        <Button size="xs" colorScheme="brand" variant="outline" onClick={() => verProntuario(c.id)}>
                          Ver prontuário
                        </Button>
                      )}
                    </HStack>
                  </Box>
                </Flex>
              </CardBody>
            </Card>
          ))}
        </VStack>
      </Box>

      {/* Modal prontuário */}
      <Modal isOpen={isOpen} onClose={onClose} size="lg" scrollBehavior="inside">
        <ModalOverlay />
        <ModalContent borderRadius="2xl">
          <ModalHeader>Prontuário médico</ModalHeader>
          <ModalCloseButton />
          <ModalBody pb={6}>
            {prontuarioLoading && <Flex justify="center" py={8}><Spinner color="brand.500" /></Flex>}
            {prontuario && (
              <VStack spacing={5} align="stretch">
                <ProntuarioRow label="Diagnóstico" value={prontuario.diagnostico} required />
                {prontuario.cid && <ProntuarioRow label="CID-10" value={prontuario.cid} mono />}
                {prontuario.prescricao && <ProntuarioRow label="Prescrição" value={prontuario.prescricao} mono />}
                {prontuario.observacoes && <ProntuarioRow label="Observações" value={prontuario.observacoes} />}
                {prontuario.retornoRecomendado && (
                  <ProntuarioRow
                    label="Retorno recomendado"
                    value={new Date(prontuario.retornoRecomendado).toLocaleDateString("pt-BR", { dateStyle: "long" })}
                  />
                )}
                <Divider />
                <Text fontSize="xs" color="gray.400">
                  Registrado em {new Date(prontuario.criadoEm).toLocaleString("pt-BR")}
                  {prontuario.atualizadoEm && ` · Atualizado em ${new Date(prontuario.atualizadoEm).toLocaleString("pt-BR")}`}
                </Text>
              </VStack>
            )}
          </ModalBody>
        </ModalContent>
      </Modal>
    </Box>
  );
}

function StatCard({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <Card flex={1} variant="outline">
      <CardBody p={4} textAlign="center">
        <Text fontSize="2xl" fontWeight="bold" color={color}>{value}</Text>
        <Text fontSize="xs" color="gray.500" mt={0.5}>{label}</Text>
      </CardBody>
    </Card>
  );
}

function ProntuarioRow({ label, value, mono = false, required = false }: {
  label: string; value: string; mono?: boolean; required?: boolean;
}) {
  return (
    <Box>
      <Text fontSize="xs" fontWeight="semibold" textTransform="uppercase" letterSpacing="wide" color="gray.400" mb={1}>
        {label}
      </Text>
      <Text
        fontSize="sm"
        color={required ? "gray.800" : "gray.700"}
        fontWeight={required ? "medium" : "normal"}
        fontFamily={mono ? "mono" : "body"}
        bg={mono ? "gray.50" : undefined}
        px={mono ? 3 : undefined}
        py={mono ? 2 : undefined}
        borderRadius={mono ? "lg" : undefined}
        whiteSpace="pre-wrap"
      >
        {value}
      </Text>
    </Box>
  );
}
