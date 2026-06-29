"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Box, Flex, HStack, VStack, Text, Heading, Button, Badge,
  Card, CardBody,
  Modal, ModalOverlay, ModalContent, ModalHeader, ModalBody, ModalFooter, ModalCloseButton,
  FormControl, FormLabel, FormHelperText,
  Input, Textarea,
  Alert, AlertIcon,
  Spinner, Divider,
  useDisclosure, useToast,
} from "@chakra-ui/react";
import { useAuth } from "@/store/auth";
import {
  getConsultasMedico, confirmarConsulta, criarProntuario,
  type ConsultaMedico, type ProntuarioInput,
} from "@/lib/api";

type StatusKey = "Agendada" | "Confirmada" | "Cancelada" | "Concluida";

const STATUS: Record<StatusKey, { label: string; colorScheme: string }> = {
  Agendada:  { label: "Agendada",   colorScheme: "yellow" },
  Confirmada:{ label: "Confirmada", colorScheme: "green"  },
  Cancelada: { label: "Cancelada",  colorScheme: "red"    },
  Concluida: { label: "Concluída",  colorScheme: "gray"   },
};

export default function MedicoDashboard() {
  const { token, nome, clear } = useAuth();
  const router = useRouter();
  const toast = useToast();
  const { isOpen, onOpen, onClose } = useDisclosure();

  const [consultas, setConsultas] = useState<ConsultaMedico[]>([]);
  const [loading, setLoading] = useState(true);
  const [consultaAtiva, setConsultaAtiva] = useState<ConsultaMedico | null>(null);

  // form prontuário
  const [diagnostico, setDiagnostico] = useState("");
  const [cid, setCid] = useState("");
  const [prescricao, setPrescricao] = useState("");
  const [obsClinicas, setObsClinicas] = useState("");
  const [retorno, setRetorno] = useState("");
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    if (!token) { router.replace("/login"); return; }
    getConsultasMedico(token)
      .then(setConsultas)
      .catch(() => toast({ title: "Erro ao carregar consultas", status: "error" }))
      .finally(() => setLoading(false));
  }, [token, router, toast]);

  function abrirProntuario(c: ConsultaMedico) {
    setConsultaAtiva(c);
    setDiagnostico(""); setCid(""); setPrescricao(""); setObsClinicas(""); setRetorno("");
    onOpen();
  }

  async function handleConfirmar(id: number) {
    if (!token) return;
    try {
      await confirmarConsulta(token, id);
      setConsultas((prev) => prev.map((c) => c.id === id ? { ...c, status: "Confirmada" } : c));
      toast({ title: "Consulta confirmada", status: "success", duration: 2000 });
    } catch (err) {
      toast({ title: err instanceof Error ? err.message : "Erro", status: "error" });
    }
  }

  async function handleConcluir() {
    if (!token || !consultaAtiva || !diagnostico.trim()) return;
    setSalvando(true);
    try {
      const body: ProntuarioInput = {
        diagnostico,
        cid: cid || undefined,
        prescricao: prescricao || undefined,
        observacoes: obsClinicas || undefined,
        retornoRecomendado: retorno || undefined,
      };
      await criarProntuario(token, consultaAtiva.id, body);
      setConsultas((prev) =>
        prev.map((c) => c.id === consultaAtiva.id ? { ...c, status: "Concluida" } : c)
      );
      toast({ title: "Prontuário registrado e consulta concluída", status: "success" });
      onClose();
    } catch (err) {
      toast({ title: err instanceof Error ? err.message : "Erro ao salvar", status: "error" });
    } finally {
      setSalvando(false);
    }
  }

  const pendentes = consultas.filter((c) => c.status === "Agendada" || c.status === "Confirmada");
  const historico  = consultas.filter((c) => c.status === "Concluida" || c.status === "Cancelada");
  const hoje = new Date().toDateString();

  return (
    <Box minH="100vh" bg="gray.50">
      {/* Header */}
      <Box bg="white" borderBottomWidth="1px" borderColor="gray.200" position="sticky" top={0} zIndex={10}>
        <Flex maxW="3xl" mx="auto" px={6} h="64px" align="center" justify="space-between">
          <HStack spacing={3}>
            <Box w={8} h={8} borderRadius="lg" bg="brand.50" display="flex" alignItems="center" justifyContent="center">
              <Text fontSize="lg">🩺</Text>
            </Box>
            <Box>
              <Text fontWeight="bold" color="gray.800" lineHeight="tight">MedAgenda</Text>
              <Text fontSize="xs" color="gray.500" lineHeight="tight">Painel do médico</Text>
            </Box>
          </HStack>
          <HStack spacing={4}>
            <Text fontSize="sm" color="gray.500" display={{ base: "none", sm: "block" }}>
              Dr(a). <Text as="strong" color="gray.800">{nome}</Text>
            </Text>
            <Button size="sm" variant="ghost" colorScheme="gray" onClick={() => { clear(); router.replace("/login"); }}>
              Sair
            </Button>
          </HStack>
        </Flex>
      </Box>

      <Box maxW="3xl" mx="auto" px={6} py={8}>
        <Heading size="md" mb={6}>Consultas</Heading>

        {/* Stats */}
        {!loading && (
          <HStack spacing={3} mb={8}>
            <StatCard label="Pendentes"  value={pendentes.length}   color="gray.800" />
            <StatCard label="Hoje"       value={pendentes.filter(c => new Date(c.dataHora).toDateString() === hoje).length} color="orange.500" />
            <StatCard label="Concluídas" value={consultas.filter(c => c.status === "Concluida").length} color="green.600" />
          </HStack>
        )}

        {loading && <Flex justify="center" py={12}><Spinner color="brand.500" size="lg" /></Flex>}

        {/* Pendentes */}
        {!loading && pendentes.length > 0 && (
          <Box mb={8}>
            <Text fontSize="xs" fontWeight="bold" textTransform="uppercase" letterSpacing="wider" color="gray.400" mb={3}>
              Pendentes
            </Text>
            <VStack spacing={3} align="stretch">
              {pendentes.map((c) => (
                <Card key={c.id} variant="outline">
                  <CardBody p={5}>
                    <Flex align="start" justify="space-between" gap={3}>
                      <Box flex={1}>
                        <HStack mb={1}>
                          <Text fontWeight="semibold" color="gray.800">{c.paciente}</Text>
                          <Badge colorScheme={STATUS[c.status as StatusKey]?.colorScheme ?? "gray"} variant="subtle">
                            {STATUS[c.status as StatusKey]?.label ?? c.status}
                          </Badge>
                        </HStack>
                        <HStack spacing={4} color="gray.500" fontSize="sm">
                          <Text>📅 {new Date(c.dataHora).toLocaleDateString("pt-BR")}</Text>
                          <Text>🕐 {new Date(c.dataHora).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</Text>
                        </HStack>
                        {c.observacoes && (
                          <Text mt={2} fontSize="sm" color="gray.500" fontStyle="italic">&ldquo;{c.observacoes}&rdquo;</Text>
                        )}
                      </Box>
                      <VStack spacing={2} align="flex-end" flexShrink={0}>
                        {c.status === "Agendada" && (
                          <Button size="sm" colorScheme="green" variant="outline" onClick={() => handleConfirmar(c.id)}>
                            Confirmar
                          </Button>
                        )}
                        {c.status === "Confirmada" && (
                          <Button size="sm" colorScheme="brand" onClick={() => abrirProntuario(c)}>
                            Concluir + Prontuário
                          </Button>
                        )}
                      </VStack>
                    </Flex>
                  </CardBody>
                </Card>
              ))}
            </VStack>
          </Box>
        )}

        {/* Histórico */}
        {!loading && historico.length > 0 && (
          <Box>
            <Text fontSize="xs" fontWeight="bold" textTransform="uppercase" letterSpacing="wider" color="gray.400" mb={3}>
              Histórico
            </Text>
            <VStack spacing={2} align="stretch">
              {historico.map((c) => (
                <Card key={c.id} variant="outline" opacity={0.6}>
                  <CardBody px={5} py={3}>
                    <Flex align="center" justify="space-between">
                      <Box>
                        <Text fontSize="sm" fontWeight="medium" color="gray.700">{c.paciente}</Text>
                        <Text fontSize="xs" color="gray.400">
                          {new Date(c.dataHora).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}
                        </Text>
                      </Box>
                      <Badge colorScheme={STATUS[c.status as StatusKey]?.colorScheme ?? "gray"} variant="subtle">
                        {STATUS[c.status as StatusKey]?.label ?? c.status}
                      </Badge>
                    </Flex>
                  </CardBody>
                </Card>
              ))}
            </VStack>
          </Box>
        )}
      </Box>

      {/* Modal de Prontuário */}
      <Modal isOpen={isOpen} onClose={onClose} size="lg" scrollBehavior="inside">
        <ModalOverlay />
        <ModalContent borderRadius="2xl">
          <ModalHeader>
            Registrar Prontuário
            {consultaAtiva && (
              <Text fontSize="sm" fontWeight="normal" color="gray.500" mt={0.5}>
                Paciente: {consultaAtiva.paciente} · {new Date(consultaAtiva.dataHora).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}
              </Text>
            )}
          </ModalHeader>
          <ModalCloseButton />

          <ModalBody pb={4}>
            <VStack spacing={5} align="stretch">
              <Alert status="info" borderRadius="xl" fontSize="sm">
                <AlertIcon />
                Ao salvar, a consulta será marcada como <strong>&nbsp;Concluída</strong>.
              </Alert>

              <FormControl isRequired>
                <FormLabel fontSize="sm">Diagnóstico</FormLabel>
                <Textarea
                  rows={3}
                  placeholder="Descrição do diagnóstico clínico..."
                  value={diagnostico}
                  onChange={(e) => setDiagnostico(e.target.value)}
                  resize="vertical"
                />
              </FormControl>

              <FormControl>
                <FormLabel fontSize="sm">CID-10</FormLabel>
                <Input
                  placeholder="Ex: J11, K21.0"
                  value={cid}
                  onChange={(e) => setCid(e.target.value)}
                  fontFamily="mono"
                  textTransform="uppercase"
                  maxLength={10}
                />
                <FormHelperText>Código internacional de doenças (opcional)</FormHelperText>
              </FormControl>

              <FormControl>
                <FormLabel fontSize="sm">Prescrição</FormLabel>
                <Textarea
                  rows={3}
                  placeholder="Medicamentos, dosagens e posologia..."
                  value={prescricao}
                  onChange={(e) => setPrescricao(e.target.value)}
                  resize="vertical"
                  fontFamily="mono"
                />
              </FormControl>

              <FormControl>
                <FormLabel fontSize="sm">Observações clínicas</FormLabel>
                <Textarea
                  rows={2}
                  placeholder="Orientações, restrições, acompanhamento..."
                  value={obsClinicas}
                  onChange={(e) => setObsClinicas(e.target.value)}
                  resize="vertical"
                />
              </FormControl>

              <FormControl>
                <FormLabel fontSize="sm">Retorno recomendado</FormLabel>
                <Input
                  type="date"
                  value={retorno}
                  onChange={(e) => setRetorno(e.target.value)}
                  min={new Date().toISOString().split("T")[0]}
                />
              </FormControl>

              <Divider />
            </VStack>
          </ModalBody>

          <ModalFooter gap={3}>
            <Button variant="ghost" colorScheme="gray" onClick={onClose}>
              Cancelar
            </Button>
            <Button
              colorScheme="brand"
              isLoading={salvando}
              isDisabled={!diagnostico.trim()}
              onClick={handleConcluir}
            >
              Salvar prontuário
            </Button>
          </ModalFooter>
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
